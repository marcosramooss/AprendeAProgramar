package com.aprendeaprogramar.grading;

import static org.assertj.core.api.Assertions.assertThat;

import com.aprendeaprogramar.course.MatchMode;

import org.junit.jupiter.api.Test;

class OutputMatcherTest {

    @Test
    void exactIgnoraEspaciosFinalesYSaltosDeLineaWindows() {
        assertThat(OutputMatcher.matches("Hola  \r\nmundo\r\n\r\n", "Hola\nmundo", MatchMode.EXACT)).isTrue();
        assertThat(OutputMatcher.matches("hola\nmundo", "Hola\nmundo", MatchMode.EXACT)).isFalse();
    }

    @Test
    void containsIgnoraMensajesDePeticionDeDatos() {
        String actual = """
                Introduce un año:
                El año 2024 es bisiesto
                """;
        assertThat(OutputMatcher.matches(actual, "El año 2024 es bisiesto", MatchMode.CONTAINS)).isTrue();
        assertThat(OutputMatcher.matches(actual, "el ano 2024 es BISIESTO", MatchMode.CONTAINS)).isTrue();
        assertThat(OutputMatcher.matches(actual, "no es bisiesto", MatchMode.CONTAINS)).isFalse();
    }

    @Test
    void containsRespetaElOrden() {
        assertThat(OutputMatcher.matches("a\nb\nc", "a\nc", MatchMode.CONTAINS)).isTrue();
        assertThat(OutputMatcher.matches("a\nb\nc", "c\na", MatchMode.CONTAINS)).isFalse();
    }

    @Test
    void comaYPuntoDecimalSonEquivalentes() {
        assertThat(OutputMatcher.matches("Media: 7,50", "Media: 7.50", MatchMode.EXACT)).isTrue();
    }
}
