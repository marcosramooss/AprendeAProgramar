#!/usr/bin/env bash
cd "$(dirname "$0")"
if [ ! -f backend/target/aprendeaprogramar.jar ]; then
  echo "Primero ejecuta ./instalar.sh"
  exit 1
fi
echo "Arrancando AprendeAProgramar en http://localhost:8080 (Ctrl+C para cerrar)"
( sleep 12; (command -v open >/dev/null && open http://localhost:8080) || (command -v xdg-open >/dev/null && xdg-open http://localhost:8080) ) >/dev/null 2>&1 &
exec java -jar backend/target/aprendeaprogramar.jar
