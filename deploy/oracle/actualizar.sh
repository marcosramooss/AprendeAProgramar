#!/usr/bin/env bash
# Descarga la última versión de main y, si hay cambios, reconstruye y reinicia la app.
set -euo pipefail
DIR="/opt/aprendeaprogramar"
cd "$DIR"
git fetch -q origin main
if [ "$(git rev-parse HEAD)" = "$(git rev-parse origin/main)" ]; then
  exit 0
fi
echo "$(date -Is) actualizando a $(git rev-parse --short origin/main)"
git reset -q --hard origin/main
cd deploy/oracle
docker compose up -d --build
docker image prune -f > /dev/null
