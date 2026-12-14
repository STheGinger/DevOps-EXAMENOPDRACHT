#!/bin/bash
# Deploy the prepared checkout. Never delete persistent storage.
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"

log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }
trap 'log "ERROR: deployment failed at line $LINENO" >&2' ERR

[[ $EUID -eq 0 ]] || fail "Run with sudo bash deploy.sh"
[[ $# -le 1 ]] || fail "Usage: sudo bash deploy.sh [--enable-funnel]"
[[ ${1:-} == '' || ${1:-} == --enable-funnel ]] || fail "Unknown option"

# Same lock as backup.sh: do not deploy during a backup.
exec 9>/run/lock/devops-backup.lock
flock -n 9 || fail "A backup, setup or deployment is already running."

log "Checking host and configuration..."
docker info >/dev/null
docker compose config --quiet
# Detect old development configuration before building or starting anything.
# Report exact source corrections rather than silently editing tracked files.
docker compose config --format json | python3 -c '
import json, sys, pathlib
config = json.load(sys.stdin)
services = config["services"]
service = services["media-catalogue"]
errors = []
for name in ("info-page", "media-catalogue"):
    build = services[name]["build"]
    context = pathlib.Path(build["context"])
    dockerfile = context / build.get("dockerfile", "Dockerfile")
    if not dockerfile.is_file():
        errors.append(f"Missing build file: {dockerfile}. Check capitalization and compose build.dockerfile.")
if not any(v.get("type") == "bind" and v.get("target") == "/run/secrets/mysql_ca.pem" and v.get("read_only") and v.get("source", "").endswith("/media-catalogue/secrets/mysql_ca.pem") for v in service.get("volumes", [])):
    errors.append("Missing read-only MySQL CA bind mount on media-catalogue.")
labels = service.get("labels", {})
if str(labels.get("traefik.enable", "")).lower() != "true" or "authelia@docker" not in labels.get("traefik.http.routers.media-catalogue.middlewares", "").split(","):
    errors.append("Catalogue Traefik routing or Authelia middleware missing (development configuration).")
if service.get("ports"):
    errors.append("Remove the temporary catalogue host port mapping before production deployment.")
if labels.get("traefik.docker.network") != config["networks"]["default"]["name"]:
    errors.append("Catalogue Traefik network label must match the default Docker network name.")
if not any(v.get("target") == "/var/lib/mysql" and v.get("type") == "volume" for v in services["media-catalogue-db"].get("volumes", [])):
    errors.append("Missing persistent MySQL data volume.")
if errors:
    print("\n".join("ERROR: " + e for e in errors), file=sys.stderr)
    sys.exit(1)
'
grep -qF '/run/secrets/mysql_ca.pem' media-catalogue/backend/database.docker.ts || fail 'database.docker.ts is missing the MySQL TLS configuration.'
if grep -qF '/ap/frontend/dist' media-catalogue/Dockerfile; then
    fail 'Correct /ap/frontend/dist to /app/frontend/dist in media-catalogue/Dockerfile.'
fi
systemctl is-active --quiet tailscaled || fail "tailscaled is not running."

# setup.sh / manual preparation must supply these files and permissions.
for file in authelia/configuration.yml authelia/users_database.yml \
    authelia/secrets/{jwt_secret,session_secret,storage_encryption_key} \
    media-catalogue/secrets/{mysql_password,mysql_root_password} \
    media-catalogue/database/init/{001_database.sql,002_schema.sql,003_privileges.sql}; do
    [[ -f $file && -s $file ]] || fail "Missing or empty file: $file"
done

for dir in authelia/data jellyfin/{config,cache,media} \
    navidrome/{data,music} audiobookshelf/{config,metadata,audiobooks} \
    media-catalogue/uploads/covers/{books,cds,dvds,audiobooks}; do
    [[ -d $dir ]] || fail "Missing directory: $dir (run setup first)."
done

# Pull only missing images to avoid surprise upgrades right before grading.
# For a deliberate upgrade, review versions and pull explicitly first.
log "Pulling missing external images..."
docker compose pull --ignore-buildable --policy missing
log "Building custom applications..."
docker compose build

# MySQL must finish its initialization before the CA is copied and the app starts.
log "Starting MySQL..."
docker compose up -d --no-deps --pull never media-catalogue-db

log "Waiting for MySQL and checking the catalogue account/schema..."
ready=0
for ((attempt=1; attempt<=60; attempt++)); do
    if docker compose exec -T --user mysql media-catalogue-db sh -ec '
        export MYSQL_PWD="$(cat /run/secrets/mysql_password)"
        exec mysql --protocol=TCP --host=127.0.0.1 --port=3306 \
            --connect-timeout=3 --ssl-mode=REQUIRED --user=catalogue \
            --database=media-catalogue --batch \
            --execute="SELECT 1 FROM books LIMIT 0; SELECT 1 FROM cds LIMIT 0; SELECT 1 FROM dvds LIMIT 0; SELECT 1 FROM audiobooks LIMIT 0;"
    ' >/dev/null 2>&1; then
        ready=1
        break
    fi
    log "MySQL not ready or schema/account unavailable (attempt $attempt/60)."
    sleep 5
done
[[ $ready == 1 ]] || fail "MySQL check failed. Inspect docker compose logs media-catalogue-db and check secrets/schema. Never delete the volume to fix this."

# Copy only the PUBLIC CA certificate from the database container.
# A changed CA requires an explicit operator decision, e.g. after SQL restoration.
CA=media-catalogue/secrets/mysql_ca.pem
TMP=$(mktemp -d)
trap 'rm -rf -- "$TMP"' EXIT
log "Checking MySQL CA certificate..."
docker compose cp media-catalogue-db:/var/lib/mysql/ca.pem "$TMP/ca.pem"
openssl x509 -in "$TMP/ca.pem" -noout >/dev/null
if [[ -d $CA && ! -L $CA ]]; then
    rmdir -- "$CA" || fail "CA path is a nonempty directory: $CA"
    log "Removed empty CA placeholder directory."
fi
if [[ -e $CA || -L $CA ]]; then
    [[ -f $CA && ! -L $CA ]] || fail "CA path is not a regular file: $CA"
    cmp -s "$TMP/ca.pem" "$CA" || fail "MySQL CA changed. Verify the database identity and update the trusted CA explicitly before deploying."
    chmod 644 "$CA"
else
    install -m 644 "$TMP/ca.pem" "$CA"
fi

log "Starting remaining services..."
docker compose up -d --no-build --pull never

# Internal HTTP checks: no new public port and no session cookie needed.
# These also verify that Express can establish TLS-authenticated MySQL connections.
log "Testing catalogue frontend and four API routes..."
ready=0
for ((attempt=1; attempt<=30; attempt++)); do
    if docker compose exec -T media-catalogue node -e '
        (async () => {
            for (const path of ["/", "/api/books", "/api/cds", "/api/dvds", "/api/audiobooks"]) {
                const response = await fetch("http://127.0.0.1:3000/catalogue" + path, { redirect: "error", signal: AbortSignal.timeout(5000) });
                if (response.status !== 200) throw new Error(path + ": HTTP " + response.status);
                if (path.startsWith("/api/")) await response.json();
                else await response.text();
                console.log(path + ": OK");
            }
        })().catch(error => { console.error(error.message); process.exitCode = 1; });
    '; then
        ready=1
        break
    fi
    sleep 3
done
[[ $ready == 1 ]] || fail "Catalogue checks failed; inspect media-catalogue logs."

# Funnel already persists across reboots. Only configure public ingress if requested.
if [[ ${1:-} == --enable-funnel ]]; then
    [[ -t 0 ]] || fail "Public ingress requires interactive confirmation."
    read -rp "Have all native admin accounts been configured privately? Type YES: " CONFIRM
    [[ $CONFIRM == YES ]] || fail "Funnel was not enabled."
    log "Enabling public HTTPS through the existing Traefik loopback port..."
    tailscale funnel --bg 8080
fi
log "Funnel configuration:"
tailscale funnel status
log "Container status:"
docker compose ps
log "Deployment steps and internal catalogue checks passed. Verify service URLs and authentication manually."
if [[ ${1:-} != --enable-funnel ]]; then
    log "Existing Funnel settings were left untouched. For a new host, configure accounts privately first."
fi
