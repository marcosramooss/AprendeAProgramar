package com.aprendeaprogramar.grading;

import java.util.ArrayList;
import java.util.List;

import com.aprendeaprogramar.course.CourseRepository;
import com.aprendeaprogramar.course.Exercise;
import com.aprendeaprogramar.course.NotFoundException;
import com.aprendeaprogramar.course.TestCase;
import com.aprendeaprogramar.execution.ExecutionResult;
import com.aprendeaprogramar.execution.ExecutionStatus;
import com.aprendeaprogramar.execution.JavaCodeRunner;
import com.aprendeaprogramar.grading.SubmissionDtos.SubmissionResult;
import com.aprendeaprogramar.grading.SubmissionDtos.TestResult;

import org.springframework.stereotype.Service;

/**
 * Corrige un ejercicio: compila una vez y ejecuta cada caso de prueba.
 */
@Service
public class GradingService {

    private static final int MAX_SHOWN_OUTPUT = 4000;

    private final CourseRepository repository;
    private final JavaCodeRunner runner;

    public GradingService(CourseRepository repository, JavaCodeRunner runner) {
        this.repository = repository;
        this.runner = runner;
    }

    public SubmissionResult submit(String exerciseId, String code) {
        Exercise exercise = repository.exercise(exerciseId)
                .orElseThrow(() -> new NotFoundException("No existe el ejercicio '" + exerciseId + "'"))
                .exercise();
        return grade(exercise, code);
    }

    public SubmissionResult grade(Exercise exercise, String code) {
        List<TestCase> tests = exercise.tests();
        try (JavaCodeRunner.CompiledProgram program = runner.compile(code)) {
            if (!program.success()) {
                return new SubmissionResult(exercise.id(), false, 0, tests.size(), 0,
                        ExecutionStatus.COMPILE_ERROR, program.diagnostics(), List.of());
            }
            List<TestResult> results = new ArrayList<>();
            int passed = 0;
            for (int i = 0; i < tests.size(); i++) {
                TestCase t = tests.get(i);
                ExecutionResult r = program.run(t.input(), exercise.filesFor(t));
                boolean ok = r.status() == ExecutionStatus.OK
                        && OutputMatcher.matches(r.stdout(), t.expected(), t.match());
                if (ok) {
                    passed++;
                }
                String name = t.name() != null ? t.name() : "Prueba " + (i + 1);
                if (t.hidden()) {
                    results.add(new TestResult(i + 1, name, true, ok, r.status(), null, null, null, null,
                            ok ? null : hintFor(r, true), r.timeMs(), null));
                } else {
                    OutputComparison.Result comparison = !ok && r.status() == ExecutionStatus.OK
                            ? OutputComparison.compare(r.stdout(), t.expected(), t.match())
                            : null;
                    results.add(new TestResult(i + 1, name, false, ok, r.status(), t.input(), t.expected(),
                            clip(r.stdout()), clip(r.stderr()),
                            ok || (comparison != null && r.hint() == null) ? null : hintFor(r, false), r.timeMs(),
                            comparison));
                }
            }
            boolean all = passed == tests.size();
            ExecutionStatus overall = results.stream().map(TestResult::status)
                    .filter(s -> s != ExecutionStatus.OK).findFirst().orElse(ExecutionStatus.OK);
            return new SubmissionResult(exercise.id(), all, passed, tests.size(), all ? exercise.xp() : 0,
                    overall, program.diagnostics(), results);
        }
    }

    private static String hintFor(ExecutionResult r, boolean hidden) {
        if (r.hint() != null) {
            return r.hint();
        }
        return hidden
                ? "Falla una prueba oculta. Piensa en casos límite: cero, negativos, valores repetidos o muy grandes."
                : "La salida no coincide con la esperada. Compara las líneas con atención.";
    }

    private static String clip(String s) {
        if (s == null || s.length() <= MAX_SHOWN_OUTPUT) {
            return s;
        }
        return s.substring(0, MAX_SHOWN_OUTPUT) + "\n…";
    }
}
