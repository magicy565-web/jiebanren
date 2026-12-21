#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage
  ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env
  ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env --apply
  ./deploy/setup-production.sh --env-file /etc/jiebanren/production.env --apply --start --model-call

The default mode prints the deployment plan. --apply initializes Fleet and
installs the provisioner. --start runs the production preflight first and then
starts the systemd service. --model-call adds one short, real model check.
EOF
}

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
env_file="$root/deploy/production.env"
apply=0
start=0
model_call=0
install_cli=0
while (($#)); do
  case "$1" in
    --env-file) env_file="$2"; shift 2 ;;
    --apply) apply=1; shift ;;
    --start) apply=1; start=1; shift ;;
    --model-call) model_call=1; shift ;;
    --install-cli) install_cli=1; shift ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option $1" >&2; usage >&2; exit 2 ;;
  esac
done

if [[ ! -f "$env_file" ]]; then
  echo "Missing environment file $env_file. Copy deploy/production.env.example first." >&2
  exit 2
fi
set -a
# shellcheck disable=SC1090
source "$env_file"
set +a

fleet_domain="${OPENMAUSBOT_FLEET_DOMAIN:-${FLEET_DOMAIN:-}}"
operator="${OPENMAUSBOT_FLEET_OPERATOR:-jiebanren-omb}"
fleet_socket="${OMB_FLEET_SOCKET:-/run/openmausbot/fleet.sock}"
cli_path="${OMB_CLI_PATH:-}"
export FLEET_DOMAIN="$fleet_domain" OPENMAUSBOT_FLEET_OPERATOR="$operator" OMB_FLEET_SOCKET="$fleet_socket"

required=(JBR_PROVISIONER_URL JBR_PROVISIONER_TOKEN_FILE JBR_OMB_TOKEN_KEK_FILE
  OMB_FLEET_SOCKET JBR_PROVISIONER_DATA_DIR FASTAI_API_KEY_FILE FASTAI_MODEL)
((install_cli)) || required+=(OMB_CLI_PATH)
missing=0
for name in "${required[@]}"; do
  value="${!name:-}"
  if [[ -z "$value" || "$value" == *__FILL_*__* ]]; then
    echo "Missing $name in $env_file" >&2
    missing=1
  fi
done
if [[ -z "$fleet_domain" || "$fleet_domain" == *__FILL_*__* ]]; then
  echo 'Missing OPENMAUSBOT_FLEET_DOMAIN in the production environment.' >&2
  missing=1
fi
((missing==0)) || exit 2

check_file() {
  local name="$1" path="$2"
  local mode
  mode="$(stat -c '%a' "$path" 2>/dev/null || echo 0)"
  [[ -f "$path" && ! -L "$path" && "$(stat -c '%h' "$path" 2>/dev/null || echo 1)" == 1 &&
     ( "$mode" == 400 || "$mode" == 600 ) ]] || {
    echo "$name must point to a private regular file: $path" >&2
    return 1
  }
}

if (( ! apply )); then
  echo 'Production deployment plan'
  echo "Fleet domain $fleet_domain"
  echo "Fleet operator $operator"
  echo "Provisioner URL $JBR_PROVISIONER_URL"
  echo "Provisioner data directory $JBR_PROVISIONER_DATA_DIR"
  echo "OpenMausBot CLI ${cli_path:-auto-install}"
  echo 'Fleet initialization will run in dry-run mode.'
  args=(--dry-run)
  ((install_cli)) && args+=(--install-cli)
  FLEET_DOMAIN="$fleet_domain" OPENMAUSBOT_FLEET_OPERATOR="$operator" \
    "$root/deploy/bootstrap-fleet.sh" "${args[@]}"
  exit 0
fi

if [[ "$(id -u)" != 0 ]]; then
  echo 'Use root for --apply because Fleet and systemd are host services.' >&2
  exit 2
fi
check_file JBR_PROVISIONER_TOKEN_FILE "$JBR_PROVISIONER_TOKEN_FILE"
check_file JBR_OMB_TOKEN_KEK_FILE "$JBR_OMB_TOKEN_KEK_FILE"
check_file FASTAI_API_KEY_FILE "$FASTAI_API_KEY_FILE"

bootstrap=(--apply)
((install_cli)) && bootstrap+=(--install-cli)
FLEET_DOMAIN="$fleet_domain" OPENMAUSBOT_FLEET_OPERATOR="$operator" \
  "$root/deploy/bootstrap-fleet.sh" "${bootstrap[@]}"

if [[ -z "$cli_path" || "$cli_path" == *__FILL_*__* ]]; then
  cli_command="$(command -v openmausbot || true)"
  if [[ -n "$cli_command" ]]; then
    cli_path="$(readlink -f "$cli_command" 2>/dev/null || printf '%s' "$cli_command")"
    if [[ "$cli_path" != *.js ]]; then
      global_root="$(npm root --global 2>/dev/null || true)"
      candidate="$global_root/openmausbot/resources/server/openmausbot.js"
      [[ -f "$candidate" ]] && cli_path="$candidate"
    fi
  fi
fi
if [[ -z "$cli_path" || "$cli_path" == *__FILL_*__* ]]; then
  echo 'Could not resolve OMB_CLI_PATH after Fleet CLI installation.' >&2
  exit 2
fi
export OMB_CLI_PATH="$cli_path"
JBR_PROVISIONER_USER="$operator" "$root/deploy/install-provisioner.sh"
install -m 0640 -o root -g "$operator" "$env_file" /etc/jiebanren/provisioner.env

check_args=()
((model_call)) && check_args+=(--model-call)
if command -v runuser >/dev/null 2>&1; then
  runuser --preserve-environment -u "$operator" -- \
    /usr/bin/node "$root/provisioner/production-check.mjs" "${check_args[@]}"
else
  echo 'runuser is required to run the preflight as the provisioner user.' >&2
  exit 2
fi

if (( start )); then
  systemctl restart jiebanren-provisioner.service
  systemctl --no-pager --full status jiebanren-provisioner.service
else
  echo 'Preflight passed. Run this command to start the connector:'
  echo '  systemctl start jiebanren-provisioner.service'
fi
