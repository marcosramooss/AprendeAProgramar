package com.aprendeaprogramar.notes;

import static org.assertj.core.api.Assertions.assertThat;

import com.aprendeaprogramar.course.CourseRepository;

import org.junit.jupiter.api.Test;

class LessonSummarizerTest {

    private static final String MD = """
            Texto de introducción. Segunda frase. Tercera frase que sobra.

            ## while

            Repite un bloque **mientras** la condición sea verdadera. La condición se comprueba antes. Esto sobra.

            ```java
            while (x < 5) {
                x++;
            }
            ```

            ```text
            salida que no interesa
            ```

            ```java
            // segundo ejemplo que no se muestra
            ```

            > Si la condición nunca es falsa tienes un **bucle infinito**. Más detalle.

            ## Operadores

            | Operador | Uso |
            |---|---|
            | `%` | Resto |

            - `break` sale del bucle. Detalle extra.
            - `continue` salta a la siguiente vuelta.
            """;

    @Test
    void resumeCadaApartado() {
        var s = LessonSummarizer.summarize("Bucles", MD);
        assertThat(s.sections()).extracting(NoteDtos.NoteSection::title)
                .containsExactly("Introducción", "while", "Operadores");

        String whileMd = s.sections().get(1).markdown();
        assertThat(whileMd).contains("Repite un bloque **mientras**").contains("La condición se comprueba antes.")
                .doesNotContain("Esto sobra");
        assertThat(whileMd).contains("while (x < 5)").doesNotContain("segundo ejemplo")
                .doesNotContain("salida que no interesa");
        assertThat(whileMd).contains("> Si la condición nunca es falsa");

        String ops = s.sections().get(2).markdown();
        assertThat(ops).contains("| `%` | Resto |").contains("- `break` sale del bucle.")
                .doesNotContain("Detalle extra");
    }

    @Test
    void extraeConceptosClave() {
        var s = LessonSummarizer.summarize("Bucles", MD);
        assertThat(s.keywords()).containsExactly("break", "continue");
    }

    @Test
    void modoCompletoConservaTodo() {
        var s = LessonSummarizer.summarize("Bucles", MD, true);
        assertThat(s.sections().get(1).markdown()).contains("Esto sobra").contains("segundo ejemplo");
    }

    @Test
    void generaIdsDeSeccionUnicos() {
        var s = LessonSummarizer.summarize("X", "## Ejemplo\nuno\n\n## Ejemplo\ndos\n");
        assertThat(s.sections()).extracting(NoteDtos.NoteSection::id).containsExactly("ejemplo", "ejemplo-2");
        assertThat(LessonSummarizer.slug("¿Qué es un array?")).isEqualTo("que-es-un-array");
    }

    @Test
    void todoElTemarioTieneApuntes() {
        var service = new NotesService(new CourseRepository());
        var notes = service.notes();
        assertThat(notes.lessons()).isGreaterThan(30);
        notes.items().forEach(m -> m.lessons().forEach(l -> {
            assertThat(l.sections()).as(l.id()).isNotEmpty();
            l.sections().forEach(sec -> assertThat(sec.markdown()).as(l.id() + "/" + sec.id()).isNotBlank());
        }));
    }
}
