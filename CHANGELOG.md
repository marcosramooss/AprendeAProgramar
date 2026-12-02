# Cambios

Todas las novedades de cada versión de AprendeAProgramar. Cada sección se publica también como notas de la
[Release](https://github.com/marcosramooss/AprendeAProgramar/releases) correspondiente.

## [1.4.0]

### Novedades

- **App instalable.** La web se puede instalar en el móvil o en el ordenador como una app más (icono propio y
  ventana sin barra del navegador), tanto la versión con servidor como la de GitHub Pages.
- **Teoría y apuntes sin conexión.** La primera visita guarda todo el temario; después las lecciones y los apuntes
  se pueden leer sin Internet. Un aviso indica cuándo no hay conexión (para ejecutar código sí hace falta).
- **Aviso claro si la red bloquea Java en el navegador.** En la versión sin servidor, si la red impide descargar
  CheerpJ, se explica qué pasa y qué hacer (otra conexión, una VPN o la app instalada) en vez de un error genérico.

## [1.3.0]

### Novedades

- **Paso a paso.** Nuevo botón en los ejercicios y en el Playground: ejecuta el programa línea a línea
  con el depurador de Java y muestra la línea que se va a ejecutar, la pila de llamadas, las variables
  de cada método (resaltando las que cambian), arrays como casillas, matrices como tablas, `ArrayList`,
  `HashMap`, objetos de tus clases y la salida hasta ese momento. Se avanza con los botones, la barra o
  las flechas del teclado, o en reproducción automática.
- **Versión sin servidor en GitHub Pages.** La web compila, ejecuta y corrige Java **en tu navegador**
  con [CheerpJ](https://cheerpj.com) (una JVM en WebAssembly): mismas pistas de error, misma corrección,
  entrada por teclado, `Lecturas`, ficheros de datos y control de bucles infinitos. No necesita
  servidor y no se duerme nunca. El paso a paso sigue necesitando el servidor.
- **Despliegue en Oracle Cloud (Always Free)** con un solo script: Docker, HTTPS automático con Caddy y
  actualización cada noche. Guía paso a paso en [`deploy/oracle`](deploy/oracle/README.md).

## [1.2.0]

### Novedades

- **Comparación de salidas al corregir.** Cuando una prueba falla, se muestra lo esperado y lo que muestra tu
  programa línea a línea, con la diferencia resaltada y una explicación en castellano: «solo cambian mayúsculas o
  tildes», «sobra una línea», «aparece en otro orden», la línea más parecida que muestra tu programa…
- **Ayuda por niveles.** Después de las pistas aparece **Ver el esquema**: la estructura de la solución (clases,
  métodos, bucles, condiciones) sin el código de cada paso. No resta XP. La solución completa sigue siendo el
  último recurso.
- **Modo examen.** En la práctica de cualquier lección: elige 30, 60, 90 o 120 minutos, se ocultan la teoría, las
  pistas y la solución, y al terminar obtienes una nota sobre 10.
- **Mi progreso** (`/progreso`):
  - **Repaso de errores**: los ejercicios que más te han costado, con el motivo del último fallo y un enlace
    directo al ejercicio.
  - **Historial de exámenes** de práctica con su nota.
  - **Copia de seguridad**: exporta tu progreso a un archivo `.json` e impórtalo en otro navegador, otro equipo
    o la versión online.
- **Aviso de servidor despertando** en la versión online cuando la primera respuesta tarda.
- **Prueba de extremo a extremo** en CI: abre la app en un navegador real, resuelve un ejercicio y comprueba la
  corrección.

## [1.1.0]

### Novedades

- Teoría ampliada: cada lección con ejercicios termina con una guía **«Cómo resolver los ejercicios»**.
- Los apuntes muestran la teoría completa de cada lección, con todos los ejemplos.

## [1.0.0]

Primera versión publicada: temario de 15 módulos, corrección automática, autocompletado al estilo de Eclipse,
apuntes, playground e instaladores con Java incluido para Windows, macOS y Linux.

[1.4.0]: https://github.com/marcosramooss/AprendeAProgramar/releases/tag/v1.4.0
[1.3.0]: https://github.com/marcosramooss/AprendeAProgramar/releases/tag/v1.3.0
[1.2.0]: https://github.com/marcosramooss/AprendeAProgramar/releases/tag/v1.2.0
[1.1.0]: https://github.com/marcosramooss/AprendeAProgramar/releases/tag/v1.1.0
[1.0.0]: https://github.com/marcosramooss/AprendeAProgramar/releases/tag/v1.0.0
