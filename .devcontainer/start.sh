#!/usr/bin/env bash
# Lance le site en mode aperçu (port 3000, ouvert automatiquement dans l'onglet « Ports »).
cd "$(dirname "$0")/.."
if ! curl -s -o /dev/null http://localhost:3000; then
  nohup npm run dev > /tmp/site.log 2>&1 &
  echo "Démarrage du site… l'aperçu s'ouvre dans quelques secondes (onglet Ports, port 3000)."
fi
