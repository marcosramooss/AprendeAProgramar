# AprendeAProgramar · Java desde cero

Plataforma web para aprender a programar en Java con **teoría, apuntes, tests y ejercicios corregidos automáticamente** sobre una **JVM real**. El temario sigue el orden y el estilo de Programación de 1.º de DAW/DAM: `BufferedReader leer`, peticiones con `System.out.print("Introduce ...: ")`, menús con `boolean salir` + `do-while` + `switch`, métodos, recursividad, excepciones propias, arrays y matrices, POO, herencia y colecciones.

## Qué incluye

- **12 módulos · 34 lecciones · 62 ejercicios** con pruebas visibles y ocultas, incluido un módulo de **repaso para el examen** (chuleta, test tipo examen y ejercicios finales con menú, métodos, recursividad, validación y excepciones propias).
- **Apuntes**: resumen automático de cada lección (idea clave, sintaxis, tablas y avisos) con vista de IDE: explorador de archivos, índice con seguimiento, búsqueda global (`/`) e impresión a PDF.
- **Editor de código** (CodeMirror) con resaltado, autocompletado y errores marcados en la línea exacta.
- **Ejecución real**: el servidor compila con `javac` y ejecuta en una JVM aparte, con entrada estándar (`stdin`).
- **Pistas en español** para los errores de compilación y las excepciones más comunes (`';' expected`, `cannot find symbol`, `NumberFormatException`, `ArrayIndexOutOfBoundsException`...).
- **Corrección flexible**: ignora los mensajes con los que se piden los datos, las mayúsculas, las tildes y la coma/punto decimal.
- **Test por lección**, pistas progresivas y solución (sin XP si se consulta antes de resolver).
- **Progreso y gamificación**: XP, niveles, racha diaria y lección siguiente sugerida (se guarda en el navegador).
- **Playground** con plantillas para practicar libremente.
- Tema claro/oscuro, diseño adaptado a móvil y accesible por teclado.

## Arquitectura

```
backend/   Spring Boot 3.5 · Java 21
  execution/  Compilación (javax.tools) y ejecución aislada en JVM hija
  grading/    Corrección por casos de prueba
  notes/      Resumen automático de las lecciones para el apartado de Apuntes
  course/     Temario en YAML (src/main/resources/course/*.yml)
frontend/  React 19 · TypeScript · Vite · CodeMirror 6 · TanStack Query · Zustand
```

En producción el frontend compilado se sirve desde el propio Spring Boot (un único contenedor).

### Límites de ejecución

Cada programa del alumno se ejecuta en un proceso `java` independiente con:

| Límite | Valor por defecto | Variable |
|--------|-------------------|----------|
| Tiempo | 5 s | `APP_EXEC_TIMEOUT` |
| Memoria | 128 MB | `APP_EXEC_MEMORY_MB` |
| Ejecuciones simultáneas | 4 | `APP_EXEC_CONCURRENCY` |
| Peticiones por IP y minuto | 40 | `APP_RATE_LIMIT` |
| Salida | 64 KB | — |

El entorno del proceso hijo se vacía y su directorio de trabajo es temporal. `docker-compose.yml` añade sistema de ficheros de solo lectura, `cap_drop: ALL`, `no-new-privileges`, límite de procesos y de memoria.

> Para abrirla al público en Internet conviene añadir un aislamiento más fuerte del código ejecutado (gVisor, nsjail o un contenedor efímero por ejecución).

## Instalar en tu ordenador (recomendado)

Solo necesitas **Java 21 (JDK)**; Maven y Node se descargan solos.

- **Windows:** doble clic en `instalar.bat` (si no tienes Java, lo instala con `winget`). Después, para abrirla, `iniciar.bat`. Si Windows tiene activado *Smart App Control* (que bloquea binarios sin firmar de las herramientas de la web), el instalador lo detecta y compila la web con una versión sin binarios nativos (`frontend/scripts/build-sin-nativos.mjs`).
- **Mac / Linux:** `./instalar.sh` y después `./iniciar.sh`.

La app se abre en http://localhost:8080. Equivale a `cd backend && ./mvnw -Papp package && java -jar target/aprendeaprogramar.jar`.

## Desarrollo

Requisitos: **JDK 21** (no basta un JRE), **Maven 3.9+**, **Node 22+**.

```bash
# Terminal 1: API en http://localhost:8080
cd backend
mvn spring-boot:run

# Terminal 2: web en http://localhost:5173 (redirige /api al backend)
cd frontend
npm install
npm run dev
```

### Con Docker

```bash
docker compose up --build
# http://localhost:8080
```

### Un único JAR

```bash
cd frontend && npm ci && npm run build && cd ..
rm -rf backend/src/main/resources/static && cp -r frontend/dist backend/src/main/resources/static
cd backend && mvn package && java -jar target/aprendeaprogramar.jar
```

## Tests

```bash
cd backend && mvn test     # motor, corrección, API y validación de TODO el temario
cd frontend && npm test    # niveles y rachas
```

`CourseContentTest` compila y ejecuta **la solución oficial de cada ejercicio contra todas sus pruebas** y comprueba que el código inicial no aprueba por sí solo. Si añades un ejercicio con un error en sus pruebas, el build falla.

## Añadir contenido

Cada módulo es un fichero YAML en `backend/src/main/resources/course/` (se ordenan por nombre):

```yaml
id: metodos
title: Métodos y recursividad
description: ...
icon: function          # rocket, variable, keyboard, git-branch, repeat, function,
                        # shield-alert, grid, box, network, layers
level: Intermedio
lessons:
  - id: metodos-intro
    title: Definir y llamar métodos
    summary: ...
    minutes: 15
    content: |
      ## Markdown con bloques de código ```java
    quiz:
      - question: ¿Qué significa `void`?
        options: ["...", "..."]
        answer: 1
        explanation: ...
    exercises:
      - id: metodos-1
        title: Saludo personalizado
        difficulty: facil      # facil | media | dificil  (20 / 35 / 50 XP)
        statement: |
          Enunciado en Markdown
        starterCode: |
          ...
        solution: |
          ...
        hints: ["...", "..."]
        tests:
          - name: Caso normal
            input: "Irene\n"
            expected: Hola, Irene. ¡Bienvenido/a!
            match: contains     # contains (por defecto) | exact
            hidden: false
```

- `contains`: cada línea esperada debe aparecer, en orden, dentro de la salida (permite que el alumno pida los datos con el texto que quiera).
- `exact`: la salida completa debe coincidir línea a línea.

## API

| Método | Ruta | Descripción |
|--------|------|-------------|
| GET | `/api/course` | Temario resumido |
| GET | `/api/lessons/{id}` | Lección completa (sin tests ocultos ni soluciones) |
| POST | `/api/run` | `{ code, stdin }` → compila y ejecuta |
| POST | `/api/exercises/{id}/submit` | `{ code }` → corrige con todas las pruebas |
| GET | `/api/exercises/{id}/solution` | Solución propuesta |
| GET | `/api/notes` | Apuntes resumidos de todo el temario |
| GET | `/actuator/health` | Estado del servicio |
