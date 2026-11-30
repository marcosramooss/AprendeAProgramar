package com.aprendeaprogramar.notes;

import java.util.List;

public final class NoteDtos {

    private NoteDtos() {
    }

    public record NotesOverview(int modules, int lessons, int sections, List<ModuleNotes> items) {
    }

    public record ModuleNotes(String id, String slug, String title, String description, String icon,
            List<LessonNotes> lessons) {
    }

    public record LessonNotes(String id, String title, String summary, List<String> keywords,
            List<NoteSection> sections, int readMinutes, boolean hasExercises) {
    }

    public record NoteSection(String id, String title, String markdown) {
    }
}
