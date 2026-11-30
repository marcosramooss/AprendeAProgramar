package com.aprendeaprogramar.course;

import java.util.List;

public record Exercise(
        String id,
        String title,
        Difficulty difficulty,
        String statement,
        String starterCode,
        String solution,
        List<String> hints,
        List<TestCase> tests) {

    public Exercise {
        difficulty = difficulty == null ? Difficulty.FACIL : difficulty;
        hints = hints == null ? List.of() : List.copyOf(hints);
        tests = tests == null ? List.of() : List.copyOf(tests);
    }

    public int xp() {
        return difficulty.xp();
    }
}
