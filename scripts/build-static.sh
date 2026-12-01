#!/usr/bin/env bash
# Genera la versión sin servidor (GitHub Pages) en site/:
#   1. exporta el temario a JSON con la propia app,
#   2. compila la web en modo estático,
#   3. añade el motor que compila y ejecuta Java en el navegador (CheerpJ).
# Uso: scripts/build-static.sh [/ruta-base/]   (por defecto /AprendeAProgramar/)
set -euo pipefail
cd "$(dirname "$0")/.."
BASE="${1:-/AprendeAProgramar/}"
OUT=site

rm -rf "$OUT" && mkdir -p "$OUT"
JAR=backend/target/aprendeaprogramar.jar
[ -f "$JAR" ] || (cd backend && ./mvnw -q -B -Papp -DskipTests package)
java -jar "$JAR" --aap.export.dir="$OUT" --server.port=0 --logging.level.root=WARN

(cd frontend && VITE_STATIC=true VITE_BASE="$BASE" npx vite build --outDir ../"$OUT"/web --emptyOutDir)
cp -r "$OUT"/web/. "$OUT"/ && rm -rf "$OUT"/web

browser-runtime/build.sh
cp browser-runtime/build/aap-browser.jar "$OUT"/
# GitHub Pages no procesa la web con Jekyll (si no, ocultaría carpetas como _assets).
touch "$OUT"/.nojekyll
echo "Versión sin servidor lista en $OUT/ (base $BASE)"
