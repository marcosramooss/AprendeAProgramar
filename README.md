<div align="center">

<img src="frontend/public/favicon.svg" alt="AprendeAProgramar" width="88" height="88" />

# AprendeAProgramar

### Aprende Java escribiendo Java.

Plataforma web para aprender a programar en **Java desde cero**: teoría clara, apuntes, tests
y **129 ejercicios corregidos automáticamente** sobre una **JVM real**.

[![CI](https://github.com/marcosramooss/AprendeAProgramar/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/marcosramooss/AprendeAProgramar/actions/workflows/ci.yml)
![Java 21](https://img.shields.io/badge/Java-21-ED8B00?logo=openjdk&logoColor=white)
![Spring Boot 3.5](https://img.shields.io/badge/Spring%20Boot-3.5-6DB33F?logo=springboot&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-646CFF?logo=vite&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-ready-2496ED?logo=docker&logoColor=white)
[![Licencia MIT](https://img.shields.io/badge/licencia-MIT-blue.svg)](LICENSE)

**[▶ Probar en el navegador](https://marcosramooss.github.io/AprendeAProgramar/)** ·
**[Versión con servidor](https://aprendeaprogramar.onrender.com)** ·
**[⬇ Descargar](https://github.com/marcosramooss/AprendeAProgramar/releases/latest)** ·
[Características](#-características) ·
[Demo](#-demo) ·
[Instalación](#-usar-la-aplicación) ·
[Arquitectura](#-arquitectura) ·
[Desarrollo](#-desarrollo) ·
[API](#-api)

<br />

<img src="docs/media/ejercicio.gif" alt="Resolver un ejercicio: el compilador marca el error con una pista en español, se corrige y se envía a corrección" width="100%" />

<sub>Escribe el código, ejecútalo en una JVM real, entiende el error con una pista en español y envíalo a corrección.</sub>

</div>

---

## 📖 Sobre el proyecto

**AprendeAProgramar** acompaña a quien empieza a programar desde el primer `println` hasta la
programación orientada a objetos. El temario sigue el orden y el estilo de la asignatura de
Programación de 1.º de **DAW/DAM**: `BufferedReader leer`, peticiones con
`System.out.print("Introduce ...: ")`, menús con `boolean salir` + `do-while` + `switch`, métodos,
recursividad, excepciones propias, arrays y matrices, POO, herencia, colecciones y ficheros.

Incluye los **ejercicios y exámenes reales del curso 2025/26** (Operación Triunfo, CALASANZ+, La isla de
Java, la Pokédex, el acta electoral...) adaptados para corregirse automáticamente.

Cada ejercicio se compila con `javac` y se ejecuta en una JVM independiente en el servidor, y se
corrige contra pruebas visibles y ocultas. No es una simulación: es Java de verdad.

## ✨ Características

| | |
|---|---|
| 📚 **Temario completo** | 15 módulos · 59 lecciones · 129 ejercicios: de los primeros pasos a POO, colecciones, **ficheros** y teoría de bases de datos y JavaFX, con un módulo de **repaso para el examen**. |
| 🎓 **Ejercicios y exámenes de clase** | La relación de estructuras de control de la UT1, prácticas de arrays, colecciones, POO y herencia, y un módulo de **exámenes de práctica** del curso 2025/26. |
| ⚙️ **Ejecución real** | El servidor compila con `javax.tools` y ejecuta en una JVM hija aislada. La entrada estándar llega **línea a línea**, como en la consola de Eclipse, así que varios `BufferedReader` o `Scanner` conviven sin problemas. |
| 🧰 **Clase `Lecturas` incluida** | `Lecturas.leerEntero(...)`, `leerSiNo(...)`, `leerOpcion(...)`... funcionan sin copiarla: si tu programa la usa, se añade al compilar. |
| 📂 **Ficheros de datos** | Los ejercicios de ficheros traen sus `.txt` (`alumnos.txt`, `candidatos.txt`...) y el programa los abre con rutas relativas, igual que en el proyecto de Eclipse. |
| ⌨️ **Autocompletado como en Eclipse** | Al escribir `.` aparecen los métodos con su firma (`String`, `ArrayList`, `HashMap`, `Math`, `System.out`… y las clases del propio alumno); **Ctrl+Espacio** muestra variables, clases y plantillas (`sysout`, `main`, `fori`, `foreach`, `try`, `leer`, `menu`…), y al elegir una clase de `java.util` o `java.io` se añade su `import`. |
| 🧭 **Errores que se entienden** | Pistas en español para los errores de compilación y excepciones más comunes (`';' expected`, `cannot find symbol`, `NumberFormatException`…), marcados en la línea exacta. |
| ✅ **Corrección flexible** | Ignora los mensajes con los que se piden datos, las mayúsculas, las tildes y la coma/punto decimal. |
| 🔍 **Qué falla, línea a línea** | Si una prueba falla, compara lo esperado con lo que muestra tu programa, resalta la diferencia y la explica («solo cambian mayúsculas», «sobra una línea», «aparece en otro orden»…). |
| 👣 **Paso a paso** | Ejecuta el programa línea a línea con el depurador de Java: la línea resaltada en el editor, la pila de llamadas y las variables de cada método (arrays como casillas, matrices como tablas, listas, mapas y objetos), marcando las que cambian. |
| ⚡ **Reto del día** | Cada día un ejercicio pendiente distinto, con XP extra si lo superas ese día. |
| 📊 **Estadísticas** | Ejercicios por semana, avance por módulo, días de práctica y porcentaje resuelto a la primera. |
| 📱 **Instalable y sin conexión** | Se instala como una app en el móvil o el ordenador, y la teoría y los apuntes se pueden leer sin Internet. |
| 🌐 **Sin servidor** | La versión de GitHub Pages compila, ejecuta y corrige Java **en tu navegador** con CheerpJ: nunca se duerme y no necesita instalar nada. |
| 🪜 **Ayuda por niveles** | Pistas → **esquema de la solución** (la estructura sin el código de cada paso, sin perder XP) → solución completa. |
| ⏱️ **Modo examen** | Reloj de 30 a 120 minutos, sin teoría, pistas ni solución, y nota sobre 10 al terminar. |
| 📈 **Mi progreso** | Repaso de los ejercicios que más te han costado, historial de exámenes y **copia de seguridad** del progreso para pasarlo a otro equipo. |
| 📝 **Apuntes con vista de IDE** | Resumen automático de cada lección con explorador de archivos, índice, búsqueda global (`/`) e impresión a PDF. |
| 🧪 **Tests por lección** | Preguntas con explicación al final de cada lección. |
| 🏆 **Gamificación** | XP, niveles, racha diaria y lección siguiente sugerida. |
| 🛝 **Playground** | Editor libre con plantillas para practicar lo que quieras. |
| 🎨 **Cuidado al detalle** | Tema claro y oscuro, diseño adaptado a móvil y accesible por teclado. |

## 🎬 Demo

### Recorrido: del inicio a la primera lección

<img src="docs/media/recorrido.gif" alt="Recorrido por la página de inicio, el temario y una lección con su test" width="100%" />

### Autocompletado al estilo de Eclipse

<img src="docs/media/autocompletado.gif" alt="Autocompletado: métodos de String al escribir un punto, plantilla fori con vista previa, sysout con Ctrl+Espacio y ejecución" width="100%" />

### Apuntes con explorador y búsqueda global

<img src="docs/media/apuntes.gif" alt="Apuntes con explorador de archivos tipo IDE y búsqueda con la tecla /" width="100%" />

### Playground con entrada por teclado

<img src="docs/media/playground.gif" alt="Playground: plantilla con BufferedReader, entrada estándar y ejecución" width="100%" />

### Capturas

<table>
  <tr>
    <td width="50%"><img src="docs/media/inicio.png" alt="Página de inicio" /><p align="center"><sub>Inicio y progreso</sub></p></td>
    <td width="50%"><img src="docs/media/temario.png" alt="Temario" /><p align="center"><sub>Temario por módulos</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/apuntes.png" alt="Apuntes" /><p align="center"><sub>Apuntes resumidos</sub></p></td>
    <td width="50%"><img src="docs/media/playground.png" alt="Playground" /><p align="center"><sub>Playground</sub></p></td>
  </tr>
  <tr>
    <td width="50%"><img src="docs/media/tema-claro.png" alt="Lección en tema claro" /><p align="center"><sub>Tema claro</sub></p></td>
    <td width="50%" align="center"><img src="docs/media/movil.png" alt="Vista móvil" height="420" /><p align="center"><sub>Vista móvil</sub></p></td>
  </tr>
</table>

## 🚀 Usar la aplicación

### En el navegador, sin servidor

Abre **https://marcosramooss.github.io/AprendeAProgramar/**. El código se compila y se ejecuta en tu
propio navegador con [CheerpJ](https://cheerpj.com) (una JVM en WebAssembly), así que está siempre
disponible. La primera ejecución tarda unos segundos mientras se descarga Java; después va fluida.
Todo funciona igual salvo el **paso a paso**, que necesita el servidor.

### Online, con servidor

Abre **https://aprendeaprogramar.onrender.com**. Está en el plan gratuito de Render: si nadie la ha
usado en un rato, la primera visita tarda cerca de un minuto en despertar (la app lo avisa).

Tu progreso se guarda en el navegador. Para pasarlo a otro equipo o a la versión instalada, usa
**Progreso → Exportar progreso** y luego **Importar progreso** en el otro sitio.

### Descargar e instalar (recomendado)

En la página de **[Releases](https://github.com/marcosramooss/AprendeAProgramar/releases/latest)**
descarga el instalador de tu sistema. **Lleva Java incluido**: no hay que instalar nada más y funciona
sin conexión a Internet.

| Sistema | Fichero | Cómo abrirlo |
|---|---|---|
| **Windows** | `AprendeAProgramar-x.y.z.exe` | Instálalo y abre *AprendeAProgramar* desde el menú Inicio o el escritorio. |
| **macOS** | `AprendeAProgramar-x.y.z.dmg` | Arrastra la app a *Aplicaciones* y ábrela como se explica abajo. |
| **Linux** | `aprendeaprogramar_x.y.z_amd64.deb` | `sudo apt install ./aprendeaprogramar_*.deb` y ábrela desde el menú. |

Al abrirla se inicia el servidor y **se abre tu navegador** en http://localhost:8080. Para cerrarla, cierra
la ventana de la consola (en Windows) o sal de la app.

#### «Aplicación no reconocida»: cómo abrirla

Los instaladores no están firmados con un certificado de pago, así que el sistema avisa la primera vez.
Es normal; el código es abierto y los instaladores se generan en GitHub Actions a partir de él.

- **Windows (SmartScreen):** en «Windows protegió su PC» pulsa **Más información → Ejecutar de todas formas**.
  Si tienes activado el *Control inteligente de aplicaciones* y lo bloquea sin opción, usa el `.jar` con Java 21
  (`java -jar aprendeaprogramar.jar`) o la versión online.
- **macOS (Gatekeeper):** clic derecho sobre la app → **Abrir** → **Abrir**. En macOS 15 o posterior, si no aparece
  la opción: *Ajustes del Sistema → Privacidad y seguridad → Abrir igualmente*.
- **Linux:** no hay aviso; si tu navegador marca el `.deb`, elige *Conservar*.

Las novedades de cada versión están en el [CHANGELOG](CHANGELOG.md).

> Los instaladores se generan solos con GitHub Actions cada vez que se publica una versión
> (`git tag v1.2.0 && git push --tags`).

### Desde el código fuente

Solo necesitas **Java 21 (JDK)**: Maven y Node se descargan solos.

| Sistema | Instalar | Abrir |
|---|---|---|
| **Windows** | doble clic en `instalar.bat` | `iniciar.bat` |
| **macOS / Linux** | `./instalar.sh` | `./iniciar.sh` |

La aplicación se abre en **http://localhost:8080**.

> [!TIP]
> En Windows, si no tienes Java, `instalar.bat` lo instala con `winget`. Si tienes activado
> **Smart App Control** (que bloquea binarios sin firmar de las herramientas de la web), el instalador
> lo detecta y compila la web con una versión sin binarios nativos
> ([`frontend/scripts/build-sin-nativos.mjs`](frontend/scripts/build-sin-nativos.mjs)).

Equivale a:

```bash
cd backend && ./mvnw -Papp package && java -jar target/aprendeaprogramar.jar
```

### Con Docker

```bash
docker compose up --build
# http://localhost:8080
```

## 🏗️ Arquitectura

Detalle completo, con las decisiones de diseño y las alternativas descartadas, en
[`docs/ARQUITECTURA.md`](docs/ARQUITECTURA.md).

```mermaid
flowchart LR
    U["Navegador<br/>React 19 · CodeMirror 6"] -- "REST /api" --> S["Spring Boot 3.5<br/>Java 21"]
    S --> T[("Temario<br/>YAML")]
    S --> N["Apuntes<br/>resumen automático"]
    S --> C["Compilación<br/>javax.tools"]
    C --> J["JVM hija aislada<br/>tiempo · memoria · salida"]
    J --> G["Corrección<br/>casos de prueba"]
```

```
backend/      Spring Boot 3.5 · Java 21
  execution/    Compilación (javax.tools) y ejecución aislada en JVM hija
  grading/      Corrección por casos de prueba
  notes/        Resumen automático de las lecciones para el apartado de Apuntes
  course/       Carga y validación del temario (los YAML están en /curso)
frontend/     React 19 · TypeScript · Vite · CodeMirror 6 · TanStack Query · Zustand
```

En producción el frontend compilado se sirve desde el propio Spring Boot: **un único JAR o un
único contenedor**.

### Seguridad y límites de ejecución

Cada programa se ejecuta en un proceso `java` independiente, con el entorno vaciado y un directorio
de trabajo temporal:

| Límite | Valor por defecto | Variable |
|--------|-------------------|----------|
| Tiempo | 5 s | `APP_EXEC_TIMEOUT` |
| Memoria | 128 MB | `APP_EXEC_MEMORY_MB` |
| Ejecuciones simultáneas | 4 | `APP_EXEC_CONCURRENCY` |
| Peticiones por IP y minuto | 40 | `APP_RATE_LIMIT` |
| Salida | 64 KB | — |

Además, cada programa se ejecuta con un **gestor de seguridad de Java** que solo le permite leer
sus clases y leer y escribir en su carpeta de trabajo: **no puede usar la red, lanzar otros
procesos ni leer ficheros del servidor** (desactivable con `APP_EXEC_SANDBOX=false`; Java 24 eliminó
esta API, así que en esas versiones el aislamiento recae solo en el contenedor).

`docker-compose.yml` añade sistema de ficheros de solo lectura, `cap_drop: ALL`,
`no-new-privileges` y límites de procesos y memoria.

### Desplegar en Oracle Cloud (gratis)

Con una máquina *Always Free* de Oracle Cloud y un solo script: Docker, HTTPS automático y
actualización cada noche. Guía completa en [`deploy/oracle`](deploy/oracle/README.md).

### Desplegar en Render

El repositorio incluye [`render.yaml`](render.yaml), preparado para el plan gratuito (una ejecución a
la vez y 96 MB por programa). En Render: **New → Blueprint** y elige este repositorio.

> [!NOTE]
> El plan gratuito se duerme tras unos minutos sin uso: la primera visita después tarda cerca de un minuto.

## 🛠️ Desarrollo

Requisitos: **JDK 21** (no basta un JRE), **Maven 3.9+** y **Node 22+**.

```bash
# Terminal 1 · API en http://localhost:8080
cd backend
mvn spring-boot:run

# Terminal 2 · web en http://localhost:5173 (redirige /api al backend)
cd frontend
npm install
npm run dev
```

### Tests y calidad

```bash
cd backend && mvn verify          # pruebas, cobertura (JaCoCo), estilo (Checkstyle) y errores probables (SpotBugs)
cd frontend && npm run lint       # análisis estático (oxlint, incluye accesibilidad)
cd frontend && npm run test:coverage
scripts/validar-temario.sh        # solo el temario
cd e2e && npx playwright test     # extremo a extremo, con la app arrancada (incluye auditoría de accesibilidad con axe)
```

`CourseContentTest` compila y ejecuta **la solución oficial de cada ejercicio contra todas sus
pruebas** y comprueba que el código inicial no aprueba por sí solo: si un ejercicio tiene un error
en sus pruebas, el build falla.

La integración continua lo ejecuta todo en cada push y exige un mínimo de cobertura: **75 %** de
líneas en el backend (ahora mismo, más del 80 %) y **85 %** en la lógica de la web (más del 90 %).
Las páginas principales se auditan con **axe** para cumplir WCAG 2.1 AA en tema claro y oscuro.

### Añadir contenido

Cada módulo es un fichero YAML en [`curso/`](curso/) (se ordenan por nombre; guía completa en [`curso/README.md`](curso/README.md)):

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

- `contains`: cada línea esperada debe aparecer, en orden, dentro de la salida (permite pedir los
  datos con el texto que se quiera).
- `exact`: la salida completa debe coincidir línea a línea.

## 🔌 API

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/course` | Temario resumido |
| `GET` | `/api/lessons/{id}` | Lección completa (sin tests ocultos ni soluciones) |
| `POST` | `/api/run` | `{ code, stdin }` → compila y ejecuta |
| `POST` | `/api/trace` | `{ code, stdin }` → ejecución paso a paso (variables y salida en cada línea) |
| `POST` | `/api/exercises/{id}/submit` | `{ code }` → corrige con todas las pruebas |
| `GET` | `/api/exercises/{id}/outline` | Esquema de la solución (estructura sin el código de cada paso) |
| `GET` | `/api/exercises/{id}/solution` | Solución propuesta |
| `GET` | `/api/notes` | Apuntes resumidos de todo el temario |
| `GET` | `/actuator/health` | Estado del servicio |

## 🙏 Créditos

Los enunciados de la UT1, los exámenes de práctica, la clase `Lecturas` y varias soluciones proceden
del repositorio de la asignatura de Programación (1.º DAW, curso 2025/26) de **Adrian A. G. Pazos**,
publicado con licencia MIT ([avisos de terceros](THIRD-PARTY-NOTICES.md)). Algunos ejercicios se han
adaptado para la corrección automática o se han reescrito corrigiendo pequeños fallos.

## 📄 Licencia

Distribuido bajo la licencia **MIT**. Consulta [`LICENSE`](LICENSE) para más información.

---

<div align="center">

Diseñado y desarrollado por **[Marcos Ramos](https://github.com/marcosramooss)**

</div>
