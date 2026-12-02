#!/usr/bin/env bash
# Valida el temario (carpeta curso/): formato, identificadores únicos y que cada solución supere sus pruebas.
set -euo pipefail
cd "$(dirname "$0")/../backend"
./mvnw -q -B -Dtest='CourseContentTest' -Dsurefire.failIfNoSpecifiedTests=false -Djacoco.skip=true test
echo "Temario correcto."
