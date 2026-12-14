#!/bin/bash
set -Eeuo pipefail
umask 077

PROJECT="/home/s168011/repos/DevOps-EXAMENOPDRACHT"
MOUNT="/mnt/backup"
BACKUP="$MOUNT/devops"
UUID="5a3010c3-9678-469e-ab00-4617ec6a9e61"

log() {
    printf '[%s] %s\n' "$(date '+%F %T')" "$*"
}
trap 'log "ERROR: Backup failed at line $LINENO (exit $?)." >&2' ERR
trap 'log "Backup cancelled. Run the script again to continue." >&2; exit 130' INT
trap 'log "Backup terminated. Run the script again to continue." >&2; exit 143' TERM

if [[ $EUID -ne 0 ]]; then
    log "Run this script with sudo." >&2
    exit 1
fi
cd "$PROJECT"

# Only one backup at a time.
exec 9>/run/lock/devops-backup.lock
if ! flock -n 9; then
    log "ERROR: Another backup is already running." >&2
    exit 1
fi

# Trigger automount, then check the actual ext4 filesystem and its UUID.
log "Checking external backup drive..."
ls "$MOUNT" >/dev/null
if [[ "$(findmnt -rn -M "$MOUNT" -t ext4 -o UUID)" != "$UUID" ]]; then
    log "ERROR: Expected external drive is not mounted. Aborting." >&2
    exit 1
fi
install -d -m 700 "$BACKUP"
mkdir -p "$BACKUP/project"
df -h "$MOUNT"

# Discover SQLite databases across the project, excluding generated files.
log "Searching for SQLite databases..."
find . \( -type d \( -name .git -o -name node_modules \
    -o -path './jellyfin/cache' \
    -o -path './media-catalogue/frontend/dist' \
    -o -path './media-catalogue/backend/dist' \) \) -prune -o \
    -type f \( -name '*.db' -o -name '*.sqlite' -o -name '*.sqlite3' \) \
    -print0 > "$BACKUP/sqlite-files.tmp"

if [[ ! -s "$BACKUP/sqlite-files.tmp" ]]; then
    log "ERROR: No SQLite databases found. Check your volume mappings." >&2
    exit 1
fi
tr '\0' '\n' < "$BACKUP/sqlite-files.tmp"

# 1. Media, configuration, secrets and source files.
log "PHASE 1/3: Backing up files..."
rsync -avhH --numeric-ids \
    --info=progress2,flist2 --stats \
    --partial-dir=.rsync-partial --no-whole-file \
    --exclude='.git/' \
    --exclude='node_modules/' \
    --exclude='/jellyfin/cache/' \
    --exclude='/media-catalogue/frontend/dist/' \
    --exclude='/media-catalogue/backend/dist/' \
    --exclude='*.db' --exclude='*.db-*' \
    --exclude='*.sqlite' --exclude='*.sqlite-*' \
    --exclude='*.sqlite3' --exclude='*.sqlite3-*' \
    ./ "$BACKUP/project/"
log "File backup completed."

# 2. Consistent SQLite copies while the applications remain online.
log "PHASE 2/3: Backing up SQLite databases..."
while IFS= read -r -d '' DB; do
    DEST="$BACKUP/project/${DB#./}"
    TMP="$DEST.tmp"
    mkdir -p "$(dirname "$DEST")"
    # Only remove temporary files on the backup drive, never live databases.
    rm -f -- "$TMP" "$TMP-wal" "$TMP-shm" "$TMP-journal"
    log "Backing up $DB ..."
    sqlite3 -batch -bail -readonly "$DB" \
        '.timeout 10000' \
        ".backup '$TMP'"
    test -s "$TMP"
    # Make the backup a self-contained database and check it before replacing
    # the previous backup. These operations only touch the temporary copy.
    log "Checking SQLite backup..."
    [[ "$(sqlite3 -batch -bail "$TMP" 'PRAGMA journal_mode=DELETE;')" == delete ]]
    [[ "$(sqlite3 -batch -bail -readonly "$TMP" 'PRAGMA quick_check;')" == ok ]]
    chown --reference="$DB" "$TMP"
    chmod --reference="$DB" "$TMP"
    mv -f -- "$TMP" "$DEST"
    rm -f -- "$DEST-wal" "$DEST-shm" "$DEST-journal"
    log "SQLite backup verified: $DB"
    du -h "$DEST"
done < "$BACKUP/sqlite-files.tmp"
rm -f "$BACKUP/sqlite-files.tmp"

# 3. Consistent logical MySQL backup (InnoDB), without stopping MySQL.
log "PHASE 3/3: Backing up MySQL..."
docker compose exec -T --user mysql media-catalogue-db sh -ec '
    export MYSQL_PWD="$(cat /run/secrets/mysql_root_password)"
    exec mysqldump --verbose --protocol=socket --user=root \
        --single-transaction --quick --no-tablespaces \
        --set-gtid-purged=OFF --databases media-catalogue
' > "$BACKUP/mysql.sql.tmp"
test -s "$BACKUP/mysql.sql.tmp"
mv -f "$BACKUP/mysql.sql.tmp" "$BACKUP/mysql.sql"
log "MySQL dump completed."
du -h "$BACKUP/mysql.sql"

# Final status. Record success only after all three phases completed.
log "Container status:"
docker compose ps
log "Remaining space:"
df -h "$MOUNT"
date --iso-8601=seconds > "$BACKUP/last-success.txt.tmp"
mv -f "$BACKUP/last-success.txt.tmp" "$BACKUP/last-success.txt"
sync -f "$BACKUP"
log "BACKUP COMPLETED SUCCESSFULLY"
