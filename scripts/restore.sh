#!/usr/bin/env bash
# Restaure une sauvegarde créée par backup.sh. ATTENTION : remplace les données actuelles.
# Usage : DATABASE_URL=... ./scripts/restore.sh backups/newgeorges-AAAAMMJJ-HHMMSS.dump
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL doit être défini}"
FILE="${1:?Indiquez le fichier .dump à restaurer}"
[ -f "$FILE" ] || { echo "Fichier introuvable : $FILE"; exit 1; }
read -r -p "Restaurer $FILE et ÉCRASER la base actuelle ? Tapez OUI : " ok
[ "$ok" = "OUI" ] || { echo "Annulé."; exit 1; }
pg_restore --clean --if-exists --no-owner --no-privileges --single-transaction --dbname="$DATABASE_URL" "$FILE"
echo "Restauration terminée."
