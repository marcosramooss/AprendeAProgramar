#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"
echo "=== AprendeAProgramar: instalación ==="
if ! command -v javac >/dev/null 2>&1; then
  echo "No se ha encontrado Java 21 (JDK)."
  if [[ "$(uname)" == "Darwin" ]] && command -v brew >/dev/null 2>&1; then
    brew install --cask temurin@21
  else
    echo "Instálalo desde https://adoptium.net/temurin/releases/?version=21 y vuelve a ejecutar este script."
    exit 1
  fi
fi
echo "Compilando la aplicación (la primera vez tarda unos minutos)..."
(cd backend && chmod +x mvnw && ./mvnw -B -Papp -DskipTests package)
echo "Instalación completada. Para abrirla en el futuro usa ./iniciar.sh"
exec ./iniciar.sh
