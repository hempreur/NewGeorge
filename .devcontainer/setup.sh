#!/usr/bin/env bash
# Préparation de l'aperçu (Codespaces) : dépendances, configuration, base de données.
set -euo pipefail
npm ci
if [ ! -f .env ]; then
  if [ -n "${CODESPACE_NAME:-}" ]; then
    URL="https://${CODESPACE_NAME}-3000.${GITHUB_CODESPACES_PORT_FORWARDING_DOMAIN}"
  else
    URL="http://localhost:3000"
  fi
  cat > .env <<ENV
DATABASE_URL=postgres://postgres:postgres@db:5432/newgeorges
APP_URL=${URL}
APP_SECRET=$(openssl rand -base64 48 | tr -d '\n')
CRON_SECRET=$(openssl rand -hex 24)
ENV
fi
# Attendre PostgreSQL
for i in $(seq 1 30); do node -e "new (require('pg').Pool)({connectionString:'postgres://postgres:postgres@db:5432/newgeorges'}).query('select 1').then(()=>process.exit(0)).catch(()=>process.exit(1))" && break; sleep 2; done
npm run db:migrate
npm run db:seed
# Aperçu sans Stripe : réservation sans acompte pour pouvoir tester le parcours.
node .devcontainer/preview-settings.mjs
echo "Aperçu prêt."
