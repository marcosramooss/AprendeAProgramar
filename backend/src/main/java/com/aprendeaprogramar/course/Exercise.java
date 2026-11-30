package com.aprendeaprogramar.course;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

public record Exercise(
        String id,
        String title,
        Difficulty difficulty,
        String statement,
        String starterCode,
        String solution,
        List<String> hints,
        List<TestCase> tests,
        Map<String, String> files) {

    public Exercise {
        difficulty = difficulty == null ? Difficulty.FACIL : difficulty;
        hints = hints == null ? List.of() : List.copyOf(hints);
        tests = tests == null ? List.of() : List.copyOf(tests);
        files = files == null ? Map.of() : java.util.Collections.unmodifiableMap(new LinkedHashMap<>(files));
    }

    public Exercise(String id, String title, Difficulty difficulty, String statement, String starterCode,
            String solution, List<String> hints, List<TestCase> tests) {
        this(id, title, difficulty, statement, starterCode, solution, hints, tests, null);
    }

    public int xp() {
        return difficulty.xp();
    }

    /** Ficheros de datos con los que se ejecuta una prueba: los del ejercicio más los de la prueba. */
    public Map<String, String> filesFor(TestCase test) {
        if (test.files().isEmpty()) {
            return files;
        }
        Map<String, String> merged = new LinkedHashMap<>(files);
        merged.putAll(test.files());
        return merged;
    }
}
