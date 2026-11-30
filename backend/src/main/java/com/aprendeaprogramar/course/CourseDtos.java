package com.aprendeaprogramar.course;

import java.util.List;

/**
 * Vistas públicas del temario. Los tests ocultos nunca se envían al navegador.
 */
public final class CourseDtos {

    private CourseDtos() {
    }

    public record CourseOverview(String title, int totalLessons, int totalExercises, int totalMinutes,
            List<ModuleSummary> modules) {
    }

    public record ModuleSummary(String id, String title, String description, String icon, String level,
            List<LessonSummary> lessons) {
    }

    public record LessonSummary(String id, String title, String summary, int minutes, int quizCount,
            List<ExerciseSummary> exercises) {
    }

    public record ExerciseSummary(String id, String title, Difficulty difficulty, int xp) {
    }

    public record LessonDetail(String id, String moduleId, String moduleTitle, String title, String summary,
            int minutes, String content, List<QuizQuestion> quiz, List<ExerciseView> exercises,
            LessonLink previous, LessonLink next, int position, int total) {
    }

    public record LessonLink(String id, String title) {
    }

    public record ExerciseView(String id, String title, Difficulty difficulty, int xp, String statement,
            String starterCode, List<String> hints, List<Example> examples, int hiddenTests,
            List<DataFile> files) {
    }

    /** Fichero de datos que el programa puede leer (por ejemplo, alumnos.txt). */
    public record DataFile(String name, String content) {
    }

    public record Example(String name, String input, String expected) {
    }

    public record Solution(String exerciseId, String code) {
    }
}
