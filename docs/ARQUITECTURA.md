# Arquitectura de AprendeAProgramar

Este documento explica cómo está construida la aplicación, por qué se tomó cada decisión y qué
alternativas se descartaron. Para instalarla o usarla, mira el [README](../README.md).

## Visión general

AprendeAProgramar es una web para aprender Java que **ejecuta Java de verdad**: el código del
alumno se compila con `javac` y se ejecuta en una JVM. Existe en tres formas que comparten el mismo
código:

| Forma | Dónde se ejecuta el Java del alumno | Para qué |
|---|---|---|
| **Con servidor** (Render, Oracle Cloud, Docker, local) | En el servidor, en una JVM hija aislada | Uso completo, con paso a paso |
| **Sin servidor** (GitHub Pages) | En el navegador, con CheerpJ (una JVM en WebAssembly) | Siempre disponible y gratis |
| **Instalada** (`.exe`, `.dmg`, `.deb`) | En el propio ordenador, con Java incluido | Uso sin conexión |

```mermaid
flowchart LR
    subgraph Navegador
        UI["Web React 19<br/>CodeMirror 6"]
        SW["Service worker<br/>(lectura sin conexión)"]
        CJ["CheerpJ + motor propio<br/>(solo versión sin servidor)"]
    end
    subgraph Servidor["Spring Boot 3.5 · Java 21"]
        API["API REST"]
        CR["CourseRepository<br/>temario YAML"]
        RUN["JavaCodeRunner<br/>javac en memoria"]
        TR["ProgramTracer<br/>depurador JDI"]
        GR["GradingService<br/>corrección"]
    end
    JVM["JVM hija aislada<br/>límites de tiempo, memoria y salida"]
    UI -- "/api" --> API
    UI -.-> SW
    UI -. "sin servidor" .-> CJ
    API --> CR
    API --> RUN --> JVM
    API --> TR --> JVM
    API --> GR --> RUN
```

## Estructura del repositorio

```
backend/          API (Spring Boot)
  course/         carga y valida el temario; esquema de soluciones
  execution/      compilación, ejecución aislada, paso a paso, pistas de error
  grading/        corrección y comparación de salidas
  notes/          apuntes generados a partir de la teoría
  export/         exportación del temario a JSON para la versión sin servidor
  web/            configuración web, límite de peticiones, errores de la API
  resources/runtime/  Lanzador (stdin línea a línea) y la clase Lecturas
curso/            el temario: un YAML por módulo (ver curso/README.md)
frontend/         web (React + Vite + TypeScript)
browser-runtime/  motor Java para ejecutar en el navegador con CheerpJ
e2e/              pruebas de extremo a extremo con Playwright
deploy/oracle/    despliegue en una máquina propia (Docker + Caddy)
scripts/          versión estática y validación del temario
```

## Flujo de una corrección

```mermaid
sequenceDiagram
    actor A as Alumno
    participant W as Web
    participant G as GradingService
    participant R as JavaCodeRunner
    participant J as JVM hija
    A->>W: Pulsa «Enviar»
    W->>G: POST /api/exercises/{id}/submit
    G->>R: compilar una vez (javac en memoria)
    alt no compila
        R-->>W: errores con línea, columna y pista en español
    else compila
        loop cada caso de prueba
            G->>R: ejecutar con la entrada del caso
            R->>J: java Lanzador Clase (stdin, límites)
            J-->>R: salida, errores, código de salida
            R-->>G: resultado
            G->>G: comparar salida (OutputMatcher)
        end
        G-->>W: resultado por prueba + comparación línea a línea
    end
    W-->>A: «¡Ejercicio superado!» o qué línea falla y por qué
```

## Decisiones principales

### 1. Ejecutar Java real en una JVM aparte

El código del alumno se compila con `javax.tools` dentro del servidor (rápido: no arranca otro
proceso para compilar) y se **ejecuta en una JVM hija**, nunca dentro del servidor.

- **Por qué:** un programa con un bucle infinito, `System.exit` o que agote la memoria no puede
  tumbar el servidor; basta con matar el proceso hijo.
- **Límites:** tiempo (5 s), memoria (`-Xmx`), tamaño de la salida y número de ejecuciones a la vez
  (un semáforo; si está lleno, la petición espera en cola).
- **Aislamiento:** un `SecurityManager` con una política generada para cada ejecución: solo puede
  leer sus clases y leer/escribir en su carpeta de trabajo (sin red, sin procesos). En Java 24+ ya no
  existe, y el aislamiento queda a cargo del contenedor (Docker sin privilegios).
- **Descartado:** ejecutar con un `ClassLoader` dentro del servidor (un fallo del alumno afectaría a
  todos) y contenedores por ejecución (demasiado lento para la respuesta inmediata que necesita un
  alumno).

### 2. Entrada por teclado como en Eclipse

En clase se crean varios `BufferedReader` o `Scanner` sobre `System.in`. Con la entrada entera de
golpe, el primero se queda todo el texto en su búfer y los demás no leen nada. El **Lanzador**
(`resources/runtime/Lanzador.java`) sustituye `System.in` por un flujo que entrega **una línea por
lectura**, igual que una consola.

### 3. Corrección tolerante pero precisa

`OutputMatcher` tiene dos modos: `contains` (cada línea esperada aparece, en orden, dentro de la
salida; ignora los mensajes de «Introduce…», mayúsculas, tildes y coma/punto decimal) y `exact`.
Cuando falla, `OutputComparison` compara línea a línea y explica la primera diferencia («solo
cambian mayúsculas», «sobra una línea», «aparece en otro orden»...).

### 4. Paso a paso con el depurador de Java

`ProgramTracer` arranca la JVM del alumno con el agente JDWP y se conecta con **JDI** (la API de
depuración de Java). Avanza línea a línea (`StepRequest`) excluyendo las clases del JDK y, en cada
paso, lee la pila de llamadas y las variables. Para saber qué parte de la salida se ha mostrado en
cada paso, el Lanzador cuenta los bytes escritos y el depurador lee ese contador.

- **Límite:** 800 pasos, suficiente para entender un bucle sin generar respuestas enormes.
- **Descartado:** instrumentar el código fuente (frágil con código del alumno que no compila bien o
  usa construcciones poco habituales).

### 5. Versión sin servidor con CheerpJ

CheerpJ ejecuta una JVM completa (Java 17) en el navegador con WebAssembly, `javac` incluido. El
motor propio (`browser-runtime/`) reutiliza las clases del servidor (pistas de error, comparación de
salidas) compiladas para Java 17 y añade:

- **Control de bucles infinitos:** CheerpJ no puede interrumpir un bucle que no cede el control, así
  que, al compilar, se añade con **ASM** una llamada a `Guard.tick()` en cada salto hacia atrás del
  bytecode (el final de cada vuelta). Cuando se agota el tiempo, el propio programa se detiene.
- **`System.exit`** se intercepta para no apagar la JVM del navegador.
- **Contenido:** `StaticExporter` exporta el temario a JSON y la web lo lee como si fuera la API.

Contrapartidas, asumidas a propósito: las pruebas ocultas viajan al navegador (se pueden ver en el
código de la página), la primera ejecución tarda unos segundos y el paso a paso necesita servidor.

### 6. Sin base de datos

El progreso (XP, ejercicios resueltos, código guardado) vive en el navegador (`localStorage`) y se
puede **exportar e importar** como JSON. Así la app funciona sin cuentas, sin servidor de datos y sin
tratar datos personales. El precio es que el progreso no se sincroniza solo entre dispositivos.

### 7. Temario como datos

Todo el contenido está en YAML (`curso/`), separado del código. Al arrancar, `CourseRepository` lo
valida (campos desconocidos, identificadores repetidos, ejercicios sin pruebas) y **una prueba
automática compila y ejecuta la solución de cada ejercicio contra sus pruebas** y comprueba que el
código inicial no las pasa. Un error en el temario no llega nunca a producción.

## Estrategia de pruebas

| Nivel | Herramienta | Qué cubre |
|---|---|---|
| Unitarias backend | JUnit 5 + AssertJ | Comparación de salidas, esquema de soluciones, pistas, ejecución, paso a paso |
| Temario | `CourseContentTest` | Cada solución supera sus pruebas (más de 200 casos) |
| Unitarias web | Vitest | Autocompletado, progreso, exámenes, importación, búsqueda |
| Extremo a extremo | Playwright | Resolver ejercicios, modo examen, paso a paso, sin conexión, versión sin servidor |
| Estáticas | Checkstyle, SpotBugs, oxlint, TypeScript | Estilo, errores probables, accesibilidad |

La CI exige un mínimo de cobertura (75 % de líneas en el backend y 85 % en la lógica de la web) y
publica el porcentaje en el resumen de cada ejecución.

## Seguridad

- Límite de peticiones por IP en las rutas que ejecutan código (`RateLimitInterceptor`).
- Programas del alumno sin red, sin procesos y limitados a su carpeta (`SecurityManager` + contenedor
  sin root).
- Nombres de ficheros de datos validados (sin rutas ni `..`).
- La API nunca devuelve las pruebas ocultas ni las soluciones salvo que el alumno las pida.

## Despliegue

```mermaid
flowchart TB
    GH["GitHub (main)"] --> CI["CI: pruebas, cobertura,<br/>análisis estático, e2e"]
    GH --> PAGES["Pages: versión sin servidor"]
    GH --> RENDER["Render: versión con servidor"]
    TAG["Etiqueta vX.Y.Z"] --> REL["Release: instaladores con Java<br/>(jlink + jpackage)"]
    GH -. "cada noche" .-> ORACLE["Oracle Cloud (opcional)"]
```

Los instaladores llevan un **runtime de Java recortado con `jlink`** (solo los módulos necesarios,
incluidos `jdk.compiler` para compilar y `jdk.jdi` para el paso a paso), empaquetado con `jpackage`.
