#!/bin/bash
# Prepare a trusted Git checkout on the existing Ubuntu/Docker host.
set -Eeuo pipefail
umask 077
cd -- "$(dirname -- "${BASH_SOURCE[0]}")"
PROJECT=$(pwd -P)

log() { printf '[%s] %s\n' "$(date '+%F %T')" "$*"; }
fail() { log "ERROR: $*" >&2; exit 1; }
trap 'log "ERROR: setup failed at line $LINENO" >&2' ERR
[[ $EUID -eq 0 ]] || fail 'Run sudo bash setup.sh from your checkout.'

# Use the same lock as deploy.sh and backup.sh.
exec 9>/run/lock/devops-backup.lock
flock -n 9 || fail 'Another backup, setup or deployment is running.'

# Docker, Tailscale, the firewall and fstab belong to host provisioning.
# Only check them here; do not reinstall or change a working host.
for cmd in docker tailscale git openssl python3 flock; do
    command -v "$cmd" >/dev/null || fail "Missing dependency: $cmd"
done
docker info >/dev/null
docker compose version >/dev/null
systemctl is-active --quiet tailscaled || fail 'tailscaled is not running.'

# Check that the source code really has been cloned, not create dummy files.
for file in compose.yaml authelia/configuration.yml info-page/src/index.html \
    media-catalogue/Dockerfile media-catalogue/backend/database.docker.ts \
    media-catalogue/database/init/{001_database.sql,002_schema.sql,003_privileges.sql}; do
    [[ -s $file ]] || fail "Missing repository file: $file"
done
[[ -s info-page/dockerfile || -s info-page/Dockerfile ]] || fail 'Missing info-page/dockerfile (or Dockerfile).'
git -c safe.directory="$PROJECT" rev-parse --is-inside-work-tree >/dev/null

# The server account uploads media; the Node and Navidrome users use UID 1000.
OWNER=${SUDO_USER:-$(stat -c %U "$PROJECT")}
[[ $OWNER != root ]] || fail 'Run with sudo from the normal server account.'
HOST_UID=$(id -u "$OWNER")
HOST_GID=$(id -g "$OWNER")
[[ $HOST_UID == 1000 ]] || fail 'Expected host account UID 1000; review container user mappings.'

# Only create missing directories. Never recursively chown existing data.
make_dir() {
    local dir=$1 mode=$2 uid=$3 gid=$4
    [[ ! -L $dir ]] || fail "Unexpected symlink: $dir"
    if [[ -d $dir ]]; then
        log "Keeping $dir"
    else
        [[ ! -e $dir ]] || fail "Not a directory: $dir"
        (umask 022; mkdir -p -- "$(dirname -- "$dir")")
        install -d -m "$mode" -o "$uid" -g "$gid" -- "$dir"
        log "Created $dir"
    fi
}

log 'Preparing persistent directory structure...'
make_dir authelia/data 700 0 0
make_dir authelia/secrets 700 0 0
make_dir media-catalogue/secrets 700 0 0
for dir in jellyfin/config jellyfin/cache jellyfin/media jellyfin/media/movies \
    jellyfin/media/series navidrome/data navidrome/music audiobookshelf/config \
    audiobookshelf/metadata audiobookshelf/audiobooks media-catalogue/uploads media-catalogue/uploads/covers \
    media-catalogue/uploads/covers/{books,cds,dvds,audiobooks}; do
    make_dir "$dir" 755 "$HOST_UID" "$HOST_GID"
done
# Navidrome's container is explicitly configured with UID/GID 1000:1000.
# Normally the host user's primary group is also 1000.

# Never place generated credentials in tracked files.
check_private() {
    local file=$1
    if [[ -n $(git -c safe.directory="$PROJECT" ls-files -- "$file") ]]; then
        fail "Credential is tracked by Git: $file"
    fi
    git -c safe.directory="$PROJECT" check-ignore -q --no-index -- "$file" ||
        fail "Add $file to .gitignore before proceeding."
    [[ ! -L $file ]] || fail "Unexpected secret symlink: $file"
    if [[ -e $file && ! -f $file && ! -d $file ]]; then
        fail "Invalid credential path: $file"
    fi
}
AUTH_FILES=(authelia/secrets/{jwt_secret,session_secret,storage_encryption_key})
DB_FILES=(media-catalogue/secrets/{mysql_password,mysql_root_password})
USER_FILE=authelia/users_database.yml
for file in "${AUTH_FILES[@]}" "${DB_FILES[@]}" "$USER_FILE"; do
    check_private "$file"
done

# Refuse to create new credentials for existing persistent databases.
# They must be recovered from backup, not silently rotated.
DB_VOLUME=$(docker compose config --format json | python3 -c \
    'import json,sys; print(json.load(sys.stdin)["volumes"]["catalogue-db-data"]["name"])')
if docker volume inspect "$DB_VOLUME" >/dev/null 2>&1; then
    for file in "${DB_FILES[@]}"; do
        [[ -f $file && -s $file ]] || fail "Existing MySQL volume but missing/invalid $file. Restore the original secret."
    done
fi
if [[ -n $(find authelia/data -type f -print -quit) ]]; then
    for file in "${AUTH_FILES[@]}" "$USER_FILE"; do
        [[ -f $file && -s $file ]] || fail "Existing Authelia data but missing/invalid $file. Restore it from backup."
    done
fi

# The uploaded checkout contains empty directories named mysql_password and
# mysql_root_password, and a zero-byte users_database.yml. Only clear empty
# placeholders after the existing-state checks above. Never remove real data.
for file in "${AUTH_FILES[@]}" "${DB_FILES[@]}" "$USER_FILE"; do
    if [[ -d $file ]]; then
        rmdir -- "$file" || fail "Not an empty placeholder directory: $file"
        log "Removed empty placeholder directory $file"
    elif [[ -f $file && ! -s $file ]]; then
        rm -- "$file"
        log "Removed empty placeholder file $file"
    fi
done

# Generate strong random values only for genuinely missing secret files.
make_secret() {
    local file=$1
    if [[ -e $file ]]; then
        log "Keeping $file"
    else
        (set -o noclobber; openssl rand -hex 32 > "$file")
        log "Generated $file"
    fi
}
for file in "${AUTH_FILES[@]}" "${DB_FILES[@]}"; do
    make_secret "$file"
done
# These are the confirmed UID/GID mappings for this rootful Docker setup.
chown 1000:999 media-catalogue/secrets/mysql_password
chown 0:999 media-catalogue/secrets/mysql_root_password
chmod 640 "${DB_FILES[@]}"
# Preserve permissions on pre-existing Authelia secrets; newly generated files
# are already owned by root and mode 600 (umask 077).

# The account file is local and ignored by Git. Never reset existing users.
if [[ ! -e $USER_FILE ]]; then
    [[ -t 0 ]] || fail 'Run setup interactively to create the first Authelia account.'
    log 'Creating the first Authelia user. Choose your own strong password.'
    read -rp 'Username: ' USERNAME
    [[ $USERNAME =~ ^[A-Za-z0-9][A-Za-z0-9._-]*$ ]] || fail 'Invalid username.'
    read -rp 'Email: ' EMAIL
    [[ $EMAIL =~ ^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$ ]] || fail 'Invalid email.'
    AUTH_IMAGE=$(docker compose config --format json | python3 -c \
        'import json,sys; print(json.load(sys.stdin)["services"]["authelia"]["image"])')
    [[ -n $AUTH_IMAGE && $AUTH_IMAGE != *$'\n'* ]] || fail 'Could not identify Authelia image.'
    docker compose pull --policy missing authelia
    # Interactive password prompt; no plaintext in the command line or history.
    docker run --rm -it --pull never "$AUTH_IMAGE" authelia crypto hash generate argon2
    read -rp 'Paste the $argon2id$... digest (without Digest:): ' HASH
    [[ $HASH =~ ^\$argon2id\$v=19\$m=[0-9]+,t=[0-9]+,p=[0-9]+\$[A-Za-z0-9+/=]+\$[A-Za-z0-9+/=]+$ ]] || fail 'Invalid Argon2id digest.'
    # Quote all user-supplied strings; the validated characters are YAML-safe.
    (set -o noclobber; printf 'users:\n  "%s":\n    disabled: false\n    displayname: "%s"\n    password: "%s"\n    email: "%s"\n    groups:\n      - users\n' \
        "$USERNAME" "$USERNAME" "$HASH" "$EMAIL" > "$USER_FILE")
    unset HASH
    log "Created $USER_FILE (not tracked by Git)."
else
    log 'Keeping existing Authelia users.'
fi

# CA certificate is deliberately NOT created here. deploy.sh retrieves the
# public CA from the actual running MySQL server after initialization.
docker compose config --quiet
log 'Setup complete. Run sudo bash deploy.sh.'
log 'On a fresh installation, initialize the native media accounts privately before enabling Funnel.'
