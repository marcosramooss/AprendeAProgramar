package com.aprendeaprogramar.course;

import java.util.List;

public record CourseModule(
        String id,
        String title,
        String description,
        String icon,
        String level,
        List<Lesson> lessons) {

    public CourseModule {
        lessons = lessons == null ? List.of() : List.copyOf(lessons);
    }
}
