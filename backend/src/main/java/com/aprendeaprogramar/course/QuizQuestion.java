package com.aprendeaprogramar.course;

import java.util.List;

public record QuizQuestion(String question, String code, List<String> options, int answer, String explanation) {

    public QuizQuestion {
        options = options == null ? List.of() : List.copyOf(options);
    }
}
