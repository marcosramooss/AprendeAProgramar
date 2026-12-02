# Temario

Cada fichero `.yml` de esta carpeta es un **módulo** del curso. Se cargan en orden alfabético
(por eso empiezan por un número: `05-bucles.yml`, `07b-repaso-examen.yml`...).

No hace falta tocar código para añadir lecciones o ejercicios: basta con editar estos ficheros.

## Formato

```yaml
id: bucles                      # único en todo el curso
title: Bucles
description: while, do-while y for.
icon: repeat                    # nombre de icono de lucide.dev
level: Básico
lessons:
  - id: while-do-while          # único; es la dirección de la lección: /leccion/while-do-while
    title: while y do-while
    summary: Repetir mientras se cumpla una condición.
    minutes: 15
    content: |                  # Markdown: títulos, listas, tablas y bloques ```java
      ## El bucle while
      ...
      ## Cómo resolver los ejercicios
      ...
    quiz:
      - question: ¿Cuántas veces se ejecuta como mínimo un do-while?
        code: |                 # opcional
          do { ... } while (false);
        options: ["0", "1", "Depende"]
        answer: 1               # índice de la respuesta correcta (empieza en 0)
        explanation: La condición se comprueba al final, así que entra al menos una vez.
    exercises:
      - id: while-1             # único en todo el curso
        title: Suma hasta cero
        difficulty: FACIL       # FACIL (20 XP), MEDIA (35 XP) o DIFICIL (50 XP)
        statement: |            # Markdown
          Lee números hasta que se introduzca un 0 y muestra la suma.
        starterCode: |          # opcional: código inicial del editor
          ...
        solution: |             # obligatoria: debe superar todas las pruebas
          ...
        hints:
          - "Lee el primer número antes del bucle."   # entre comillas si lleva ": "
        files:                  # opcional: ficheros de datos que el programa puede abrir
          datos.txt: |
            ...
        tests:
          - name: Tres números
            input: "4\n5\n6\n0\n"            # entrada estándar, una línea por dato
            expected: "Suma: 15"
            match: contains                  # contains (por defecto) o exact
          - name: Solo cero
            input: "0\n"
            expected: "Suma: 0"
            hidden: true                     # no se enseña al alumno
```

### Cómo se compara la salida

- **`contains`** (por defecto): cada línea esperada debe aparecer, en orden, dentro de alguna línea de
  la salida. Así no importa el texto con el que el programa pide los datos. Ignora mayúsculas, tildes,
  espacios repetidos y si el decimal va con coma o punto.
- **`exact`**: la salida debe coincidir línea a línea (solo ignora espacios al final y la coma/punto decimal).

## Validación

Cada cambio en esta carpeta se comprueba solo en GitHub Actions. También puedes hacerlo en tu equipo:

```bash
scripts/validar-temario.sh
```

La validación comprueba que:

1. Todos los ficheros tienen el formato correcto (un campo mal escrito es un error).
2. Los identificadores de módulos, lecciones y ejercicios no se repiten.
3. Cada ejercicio tiene solución y al menos una prueba, y cada pregunta del test tiene una respuesta válida.
4. **La solución de cada ejercicio supera todas sus pruebas** y el código inicial no las supera.
