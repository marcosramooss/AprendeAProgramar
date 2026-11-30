package com.aprendeaprogramar.grading;

import static org.assertj.core.api.Assertions.assertThat;

import com.aprendeaprogramar.course.MatchMode;
import com.aprendeaprogramar.grading.OutputComparison.LineState;
import com.aprendeaprogramar.grading.OutputComparison.Result;

import org.junit.jupiter.api.Test;

class OutputComparisonTest {

    @Test
    void exactSeñalaLaLineaDistintaYQueSoloCambianMayusculas() {
        Result r = OutputComparison.compare("Hola\nmundo", "Hola\nMundo", MatchMode.EXACT);
        assertThat(r.lines()).extracting(OutputComparison.LineCheck::state)
                .containsExactly(LineState.OK, LineState.DIFF);
        assertThat(r.summary()).contains("Línea 2").contains("mayúsculas");
    }

    @Test
    void exactDetectaLineasQueFaltanYQueSobran() {
        Result falta = OutputComparison.compare("1\n2", "1\n2\n3", MatchMode.EXACT);
        assertThat(falta.lines().get(2).state()).isEqualTo(LineState.MISSING);
        assertThat(falta.summary()).contains("termina antes");

        Result sobra = OutputComparison.compare("1\n2\n3\n", "1\n2", MatchMode.EXACT);
        assertThat(sobra.lines().get(2).state()).isEqualTo(LineState.EXTRA);
        assertThat(sobra.summary()).contains("Sobra");
    }

    @Test
    void exactExplicaTextoDeMasAlFinal() {
        Result r = OutputComparison.compare("Total: 5 euros", "Total: 5", MatchMode.EXACT);
        assertThat(r.summary()).contains("texto de más").contains("euros");
    }

    @Test
    void containsIndicaLaLineaQueFaltaYLaMasParecida() {
        String actual = "Introduce un número:\nLa media es 4.5\n";
        Result r = OutputComparison.compare(actual, "La media es 5.5", MatchMode.CONTAINS);
        assertThat(r.lines()).singleElement().extracting(OutputComparison.LineCheck::state)
                .isEqualTo(LineState.MISSING);
        assertThat(r.summary()).contains("no aparece").contains("La media es 4.5");
    }

    @Test
    void containsLocalizaEnQueLineaAparece() {
        Result r = OutputComparison.compare("Dime algo:\nHOLA", "hola", MatchMode.CONTAINS);
        assertThat(r.lines().get(0).state()).isEqualTo(LineState.OK);
        assertThat(r.lines().get(0).actualLine()).isEqualTo(2);
    }

    @Test
    void containsDetectaOrdenIncorrecto() {
        Result r = OutputComparison.compare("b\na", "a\nb", MatchMode.CONTAINS);
        assertThat(r.lines()).extracting(OutputComparison.LineCheck::state)
                .containsExactly(LineState.OK, LineState.MISSING);
        assertThat(r.summary()).contains("otro orden");
    }

    @Test
    void sinSalidaLoDiceClaramente() {
        assertThat(OutputComparison.compare("", "Hola", MatchMode.EXACT).summary()).contains("no muestra nada");
        assertThat(OutputComparison.compare("", "Hola", MatchMode.CONTAINS).summary()).contains("no muestra nada");
    }
}
