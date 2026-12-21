#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage
  FLEET_DOMAIN= fleet-operator ./deploy/bootstrap-fleet.sh [--dry-run|--apply] [--install-cli]

The default mode prints the OpenMausBot Fleet plan. --apply performs fleet init.
--install-cli installs the pinned OpenMausBot npm package before the plan or apply.
EOF
}

apply=0
install_cli=0
for arg in "$@"; do
  case "$arg" in
    --apply) apply=1 ;;
    --dry-run) apply=0 ;;
    --install-cli) install_cli=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option $arg" >&2; usage >&2; exit 2 ;;
  esac
done

if [[ "$(id -u)" != 0 ]]; then
  echo 'Run Fleet initialization as root on the Linux operator.' >&2
  exit 2
fi
: "${FLEET_DOMAIN:?Set FLEET_DOMAIN to the customer Fleet DNS name.}"
operator="${OPENMAUSBOT_FLEET_OPERATOR:-jiebanren-omb}"
version="${OPENMAUSBOT_VERSION:-0.1.213}"
cli="${OMB_CLI_PATH:-}"

if (( install_cli )); then
  command -v npm >/dev/null || { echo 'npm is required for --install-cli.' >&2; exit 2; }
  npm install --global "openmausbot@${version}"
  cli="$(command -v openmausbot)"
fi
if [[ -z "$cli" ]]; then
  cli="$(command -v openmausbot || true)"
fi
if [[ -z "$cli" || ! -f "$cli" ]]; then
  echo 'Set OMB_CLI_PATH or install the OpenMausBot CLI before continuing.' >&2
  exit 2
fi

if [[ "$cli" == *.js ]]; then
  cli_cmd=(node "$cli")
else
  cli_cmd=("$cli")
fi
cli_version=$("${cli_cmd[@]}" --version)
echo "OpenMausBot CLI $cli_version"
echo "Fleet domain $FLEET_DOMAIN"
echo "Fleet operator $operator"
if (( apply )); then
  "${cli_cmd[@]}" fleet init --domain "$FLEET_DOMAIN" --operator "$operator"
  install -d -o "$operator" -g "$operator" -m 0700 /var/lib/jiebanren-provisioner
  install -d -m 0750 /etc/jiebanren /etc/jiebanren/secrets
  echo 'Fleet initialized. Install the provisioner service and place its secret files before starting it.'
else
  "${cli_cmd[@]}" fleet init --domain "$FLEET_DOMAIN" --operator "$operator" --dry-run
  echo 'Dry run complete. Re-run with --apply to initialize Fleet.'
fi
