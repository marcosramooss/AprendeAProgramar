#!/usr/bin/env bash
# Genera aap-browser.jar: el motor que compila y ejecuta Java dentro del navegador con CheerpJ.
# Reutiliza clases del servidor (pistas de error, comparación de salidas) compiladas para Java 17,
# la versión de Java que ofrece CheerpJ.
set -euo pipefail
cd "$(dirname "$0")"
B=../backend/src/main/java/com/aprendeaprogramar
OUT=build/classes
ASM_VERSION=9.7.1
rm -rf build && mkdir -p "$OUT/runtime" build/lib
# ASM (licencia BSD) para añadir el control de tiempo a los bucles del alumno.
env -u MSYS_NO_PATHCONV ../backend/mvnw -q -B dependency:copy -Dartifact=org.ow2.asm:asm:$ASM_VERSION -DoutputDirectory=build/lib
ASM_JAR=build/lib/asm-$ASM_VERSION.jar
(cd "$OUT" && jar --extract --file "../../$ASM_JAR" && rm -rf META-INF module-info.class)
javac --release 17 -cp "$ASM_JAR" -encoding UTF-8 -nowarn -d "$OUT" \
  $(find src -name '*.java') \
  "$B/execution/ErrorHints.java" \
  "$B/execution/SourceAnalyzer.java" \
  "$B/grading/OutputMatcher.java" \
  "$B/grading/OutputComparison.java"
cp ../backend/src/main/resources/runtime/Lecturas.java "$OUT/runtime/Lecturas.java"
jar --create --file build/aap-browser.jar -C "$OUT" .
echo "build/aap-browser.jar ($(wc -c < build/aap-browser.jar) bytes)"
