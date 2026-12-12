#!/usr/bin/env bash
# Sauvegarde complète de la base (données + images) au format pg_dump compressé.
# Usage : DATABASE_URL=... ./scripts/backup.sh [dossier]   (par défaut ./backups)
# Conserve les 30 dernières sauvegardes.
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL doit être défini}"
DIR="${1:-./backups}"
KEEP="${BACKUP_KEEP:-30}"
mkdir -p "$DIR"
FILE="$DIR/newgeorges-$(date +%Y%m%d-%H%M%S).dump"
pg_dump --format=custom --no-owner --no-privileges --dbname="$DATABASE_URL" --file="$FILE"
chmod 600 "$FILE"
echo "Sauvegarde créée : $FILE ($(du -h "$FILE" | cut -f1))"
ls -1t "$DIR"/newgeorges-*.dump 2>/dev/null | tail -n +"$((KEEP + 1))" | xargs -r rm -f
