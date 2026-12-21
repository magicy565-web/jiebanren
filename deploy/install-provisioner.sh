#!/usr/bin/env bash
set -Eeuo pipefail

usage() {
  cat <<'EOF'
Usage
  ./deploy/install-provisioner.sh [--start]

Copies the dependency-free provisioner into /opt/jiebanren, installs the
systemd unit and creates private directories. It never creates secret values.
Use --start only after /etc/jiebanren/provisioner.env and both secret files exist.
EOF
}

start=0
for arg in "$@"; do
  case "$arg" in
    --start) start=1 ;;
    -h|--help) usage; exit 0 ;;
    *) echo "Unknown option $arg" >&2; usage >&2; exit 2 ;;
  esac
done
if [[ "$(id -u)" != 0 ]]; then
  echo 'Run the provisioner installer as root.' >&2
  exit 2
fi

source_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
install_root="${JBR_INSTALL_ROOT:-/opt/jiebanren}"
service_user="${JBR_PROVISIONER_USER:-jiebanren-omb}"
if ! id "$service_user" >/dev/null 2>&1; then
  useradd --system --home-dir /var/lib/jiebanren-provisioner --create-home --shell /usr/sbin/nologin "$service_user"
fi
install -d -o "$service_user" -g "$service_user" -m 0700 /var/lib/jiebanren-provisioner
install -d -m 0750 /etc/jiebanren /etc/jiebanren/secrets
install -d -m 0755 "$install_root"
rm -rf "$install_root/provisioner"
cp -a "$source_root/provisioner" "$install_root/provisioner"
chown -R root:root "$install_root/provisioner"
chmod -R a-w "$install_root/provisioner"
install -m 0644 "$source_root/deploy/jiebanren-provisioner.service" /etc/systemd/system/jiebanren-provisioner.service
if [[ ! -e /etc/jiebanren/provisioner.env ]]; then
  install -m 0640 -o root -g "$service_user" "$source_root/deploy/provisioner.env.example" /etc/jiebanren/provisioner.env
  echo 'Edit /etc/jiebanren/provisioner.env before starting the service.'
fi
systemctl daemon-reload
systemctl enable jiebanren-provisioner.service
if (( start )); then
  test -s /etc/jiebanren/provisioner.env
  systemctl restart jiebanren-provisioner.service
  systemctl --no-pager --full status jiebanren-provisioner.service
else
  echo 'Provisioner installed but not started. Run production preflight, then rerun with --start.'
fi
