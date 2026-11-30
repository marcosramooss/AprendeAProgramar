package com.aprendeaprogramar.course;

import java.util.List;

public record Lesson(
        String id,
        String title,
        String summary,
        int minutes,
        String content,
        List<QuizQuestion> quiz,
        List<Exercise> exercises) {

    public Lesson {
        quiz = quiz == null ? List.of() : List.copyOf(quiz);
        exercises = exercises == null ? List.of() : List.copyOf(exercises);
        minutes = minutes <= 0 ? 10 : minutes;
    }
}
