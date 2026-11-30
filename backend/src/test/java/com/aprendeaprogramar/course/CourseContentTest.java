package com.aprendeaprogramar.course;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.stream.Stream;

import com.aprendeaprogramar.execution.ExecutionProperties;
import com.aprendeaprogramar.execution.JavaCodeRunner;
import com.aprendeaprogramar.grading.GradingService;
import com.aprendeaprogramar.grading.SubmissionDtos.SubmissionResult;

import org.junit.jupiter.api.DynamicTest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestFactory;

/**
 * Garantiza la calidad del temario: cada solución oficial compila y supera todas
 * sus pruebas, y ningún código inicial aprueba sin que el alumno haga nada.
 */
class CourseContentTest {

    private static final CourseRepository REPO = new CourseRepository();
    private static final JavaCodeRunner RUNNER = new JavaCodeRunner(
            new ExecutionProperties(Duration.ofSeconds(10), 256, 65536, 4, Duration.ofSeconds(60)));
    private static final GradingService GRADING = new GradingService(REPO, RUNNER);

    @Test
    void elTemarioSeCargaCompleto() {
        assertThat(REPO.modules()).isNotEmpty();
        assertThat(REPO.allExercises()).isNotEmpty();
    }

    @TestFactory
    Stream<DynamicTest> cadaSolucionSuperaSusPruebas() {
        return REPO.allExercises().stream().map(ref -> DynamicTest.dynamicTest(ref.exercise().id(), () -> {
            SubmissionResult r = GRADING.grade(ref.exercise(), ref.exercise().solution());
            assertThat(r.diagnostics()).as("diagnósticos de " + ref.exercise().id())
                    .noneMatch(d -> "ERROR".equals(d.severity()));
            assertThat(r.results()).as("resultados de " + ref.exercise().id()).allMatch(t -> t.passed());
            assertThat(r.passed()).isTrue();
        }));
    }

    @TestFactory
    Stream<DynamicTest> elCodigoInicialNoResuelveElEjercicio() {
        return REPO.allExercises().stream()
                .filter(ref -> ref.exercise().starterCode() != null)
                .map(ref -> DynamicTest.dynamicTest(ref.exercise().id(), () -> {
                    SubmissionResult r = GRADING.grade(ref.exercise(), ref.exercise().starterCode());
                    assertThat(r.passed()).as("el código inicial de " + ref.exercise().id() + " ya aprueba").isFalse();
                }));
    }
}
