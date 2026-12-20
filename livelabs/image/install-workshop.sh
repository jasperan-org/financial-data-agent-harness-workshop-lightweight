#!/usr/bin/env bash
# install-workshop.sh — installs the Financial Data Agent workshop on an
# Oracle Linux 8 OCI instance (VM.Standard.E5.Flex, 4 OCPUs / 32 GB / 100 GB
# boot volume recommended) so it can be captured as a LiveLabs custom image.
#
#   sudo bash livelabs/image/install-workshop.sh            # from a repo checkout
#   sudo OCI_GENAI_API_KEY=... bash livelabs/image/install-workshop.sh
#
# Idempotent: re-run it after pulling repo changes. What it does:
#   1. grows the root filesystem to the boot volume size;
#   2. installs Python 3.11, Node.js 20, Docker CE + compose, git, jq;
#   3. syncs the repo to $WS_DIR (default /home/oracle/financial-data-agent);
#   4. builds the venv (notebook + backend deps + JupyterLab) and the React UI;
#   5. starts Oracle AI Database 26ai Free (gvenzl/oracle-free:23-faststart);
#   6. writes app/.env and runs bootstrap.py, seed.py, setup_advanced.py once,
#      exactly as the Codespace does before learners open the notebook;
#   7. installs and starts the fda-* systemd units and helper commands;
#   8. wires the noVNC desktop (if setup-desktop.sh already ran).
#
# OCI_GENAI_API_KEY / OCI_GENAI_ENDPOINT / TAVILY_API_KEY in the environment
# are used for the seed step only and are never written to disk.
#
# Environment overrides: APP_USER (oracle), WS_DIR, RESEED=1 (re-run the seed
# scripts even if the AGENT schema is already populated).
set -Eeuo pipefail
trap 'echo "install-workshop.sh: failed at line $LINENO: $BASH_COMMAND" >&2' ERR

APP_USER=${APP_USER:-oracle}
WS_DIR=${WS_DIR:-/home/$APP_USER/financial-data-agent}
SRC_DIR=$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)
KIT_DIR="$SRC_DIR/livelabs/image"
DESKTOP_GUIDE_URL=${DESKTOP_GUIDE_URL:-https://oracle-livelabs.github.io/analytics-ai/financial-data-agent-26ai/workshops/desktop/}
DESKTOP_APP1_URL=${DESKTOP_APP1_URL:-http://localhost:8888/lab/tree/notebook_student.ipynb}
DESKTOP_APP2_URL=${DESKTOP_APP2_URL:-http://localhost:3000}

log() { printf '\n==> %s\n' "$*"; }
as_app() { sudo -u "$APP_USER" -H "$@"; }

[[ $EUID -eq 0 ]] || { echo "Run as root: sudo bash $0" >&2; exit 1; }
el=$(uname -r | grep -oP 'el\d' || true)
case $el in
  el8) ;;
  el9) echo "WARNING: LiveLabs asks for OL8 when the image needs noVNC (open OL9 noVNC issue)." >&2 ;;
  *) echo "Oracle Linux 8 is required (kernel $(uname -r))." >&2; exit 1 ;;
esac

log "1/8 Growing the root filesystem to the boot volume size"
if [[ -x /usr/libexec/oci-growfs ]]; then
  /usr/libexec/oci-growfs -y || echo "oci-growfs made no change"
fi
df -h /

log "2/8 Installing OS packages (Python 3.11, Node.js 20, Docker CE)"
dnf -y install dnf-plugins-core git jq rsync tar unzip gcc make openssl curl \
  python3.11 python3.11-pip python3.11-devel
dnf -y module reset nodejs
dnf -y module enable nodejs:20
dnf -y install nodejs
if ! rpm -q docker-ce >/dev/null 2>&1; then
  # The AppStream container-tools stack (podman/runc) conflicts with containerd.io.
  dnf -y remove podman podman-docker buildah runc containers-common || true
  dnf config-manager --add-repo https://download.docker.com/linux/centos/docker-ce.repo
  dnf -y install docker-ce docker-ce-cli containerd.io docker-compose-plugin
fi
systemctl enable --now docker
id "$APP_USER" >/dev/null 2>&1 || useradd -m "$APP_USER"
# docker: fda-status and the seed scripts; systemd-journal: journalctl -u fda-*.
usermod -aG docker,systemd-journal "$APP_USER"
node --version
python3.11 --version
docker compose version

log "3/8 Syncing the workshop to $WS_DIR"
mkdir -p "$WS_DIR"
if [[ $(realpath "$SRC_DIR") != $(realpath "$WS_DIR") ]]; then
  # Excluded paths are also protected from --delete, so the venv, node_modules
  # and the local .env survive re-runs.
  rsync -a --delete \
    --exclude .git/ --exclude .venv/ --exclude node_modules/ --exclude app/frontend/dist/ \
    --exclude __pycache__/ --exclude .ipynb_checkpoints/ --exclude .devcontainer/logs/ \
    --exclude app/.env \
    "$SRC_DIR/" "$WS_DIR/"
fi
chown -R "$APP_USER:$APP_USER" "$WS_DIR"
# Pristine notebooks, restored by prepare-capture.sh after test runs.
mkdir -p /usr/local/share/fda
rsync -a --delete --include '*.ipynb' --exclude '*' "$WS_DIR/workshop/" /usr/local/share/fda/notebooks/

log "4/8 Building the Python venv and the React UI"
cd "$WS_DIR" # sudo -u keeps the cwd; /root is unreadable for $APP_USER
as_app python3.11 -m venv "$WS_DIR/.venv"
as_app "$WS_DIR/.venv/bin/pip" install -q --upgrade pip
as_app "$WS_DIR/.venv/bin/pip" install -q \
  -r "$WS_DIR/requirements.txt" -r "$WS_DIR/app/backend/requirements.txt" jupyterlab
# No "get notified about Jupyter news?" popup over the notebook.
as_app "$WS_DIR/.venv/bin/jupyter" labextension disable "@jupyterlab/apputils-extension:announcements"
as_app bash -c "cd '$WS_DIR/app/frontend' && npm ci --no-audit --no-fund && npm run build"

log "5/8 Starting Oracle AI Database 26ai Free (first pull is several GB)"
docker compose -f "$WS_DIR/livelabs/image/docker-compose.yml" up -d --wait

log "6/8 Writing app/.env and seeding the database"
env_file="$WS_DIR/app/.env"
if [[ ! -f $env_file ]]; then
  install -m 600 -o "$APP_USER" -g "$APP_USER" "$WS_DIR/app/.env.example" "$env_file"
fi
install -d /usr/local/lib/fda
install -m 644 "$KIT_DIR/bin/fda-lib.sh" /usr/local/lib/fda/fda-lib.sh
printf 'APP_USER=%s\nWS_DIR=%s\n' "$APP_USER" "$WS_DIR" >/etc/fda.conf
# shellcheck source=bin/fda-lib.sh
. /usr/local/lib/fda/fda-lib.sh
# OCI-only, same pins as .devcontainer/setup_runtime.sh. The key stays the
# .env.example placeholder: the backend refuses to start with no key at all,
# and fda-status treats the placeholder as "not set".
fda_env_set "$env_file" LLM_PROVIDER oci
fda_env_set "$env_file" LLM_MODEL xai.grok-4.3
fda_env_set "$env_file" OPENAI_API_KEY ""
fda_env_set "$env_file" LLM_FALLBACK_MODEL ""
if [[ -z $(fda_env_get "$env_file" OCI_GENAI_API_KEY) ]]; then
  fda_env_set "$env_file" OCI_GENAI_API_KEY replace-me-with-your-oci-genai-key
fi

# Written only after all three scripts succeed, so a failed seed is retried on
# the next run. (bootstrap.py alone already creates the embedder and toolbox.)
seed_marker=/var/lib/fda/seeded
if [[ -f $seed_marker && ${RESEED:-0} != 1 ]]; then
  echo "Database already seeded ($seed_marker); RESEED=1 forces a re-seed."
else
  seed_env=()
  for var in OCI_GENAI_API_KEY OCI_GENAI_ENDPOINT TAVILY_API_KEY; do
    if [[ -n ${!var:-} ]]; then
      seed_env+=("$var=${!var}")
    fi
  done
  # The scripts download the ONNX models and the oracle/skills tarball. On a
  # test build the VCN resolver failed ~3% of lookups, so retry; every script
  # is idempotent (ensure-style DDL, FINANCE drop + re-create).
  for script in bootstrap.py seed.py setup_advanced.py; do
    for attempt in 1 2 3; do
      echo "--- app/scripts/$script (attempt $attempt)"
      if as_app env "${seed_env[@]}" bash -c "cd '$WS_DIR/app' && exec '$WS_DIR/.venv/bin/python' scripts/$script"; then
        break
      fi
      ((attempt < 3)) || exit 1
      sleep 15
    done
  done
  mkdir -p /var/lib/fda
  date -Is >"$seed_marker"
fi

log "7/8 Installing fda-* systemd units and helper commands"
for cmd in fda-firstboot fda-status fda-set-llm-key fda-restart fda-wait-http; do
  install -m 755 "$KIT_DIR/bin/$cmd" "/usr/local/bin/$cmd"
done
# sudo's secure_path and the LiveLabs login shells omit /usr/local/bin.
for cmd in fda-status fda-set-llm-key fda-restart; do
  ln -sf "/usr/local/bin/$cmd" "/usr/bin/$cmd"
done
for unit in "$KIT_DIR"/systemd/*.service; do
  sed -e "s|@WS_DIR@|$WS_DIR|g" -e "s|@APP_USER@|$APP_USER|g" "$unit" \
    >"/etc/systemd/system/$(basename "$unit")"
done
cat >/etc/sudoers.d/fda <<EOF
# Lets the desktop user restart the workshop services (fda-set-llm-key, fda-restart).
$APP_USER ALL=(root) NOPASSWD: /usr/bin/systemctl restart fda-backend.service fda-jupyter.service, /usr/bin/systemctl restart ${FDA_SERVICES[*]}
EOF
chmod 440 /etc/sudoers.d/fda
visudo -cf /etc/sudoers.d/fda
systemctl daemon-reload
systemctl enable fda-firstboot.service "${FDA_SERVICES[@]}"
# The compose up above started the container outside systemd; hand it over.
systemctl restart "${FDA_SERVICES[@]}"

log "8/8 Wiring the noVNC desktop"
vnc_unit="/etc/systemd/system/vncserver_${APP_USER}@:1.service"
ll_init="/home/$APP_USER/.livelabs/init_ll_windows.sh"
if [[ -f $vnc_unit ]]; then
  # Chrome opens the guide + apps when VNC starts; wait until they answer.
  if ! grep -q '^After=.*fda-frontend.service' "$vnc_unit"; then
    sed -i '/^After=/ s/$/ fda-frontend.service fda-jupyter.service/' "$vnc_unit"
  fi
  systemctl daemon-reload
  grep '^After=' "$vnc_unit"
else
  echo "noVNC not configured yet (no $vnc_unit). Run setup-desktop.sh, then re-run this script."
fi
if [[ -f $ll_init ]]; then
  sed -i \
    -e "s|^desktop_guide_url=.*|desktop_guide_url=\"$DESKTOP_GUIDE_URL\"|" \
    -e "s|^desktop_app1_url=.*|desktop_app1_url=\"$DESKTOP_APP1_URL\"|" \
    -e "s|^desktop_app2_url=.*|desktop_app2_url=\"$DESKTOP_APP2_URL\"|" \
    "$ll_init"
fi

echo
/usr/local/bin/fda-status --wait 300
