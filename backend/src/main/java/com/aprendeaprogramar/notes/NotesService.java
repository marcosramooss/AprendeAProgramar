package com.aprendeaprogramar.notes;

import java.util.ArrayList;
import java.util.List;

import com.aprendeaprogramar.course.CourseModule;
import com.aprendeaprogramar.course.CourseRepository;
import com.aprendeaprogramar.course.Lesson;
import com.aprendeaprogramar.notes.NoteDtos.LessonNotes;
import com.aprendeaprogramar.notes.NoteDtos.ModuleNotes;
import com.aprendeaprogramar.notes.NoteDtos.NotesOverview;

import org.springframework.stereotype.Service;

/**
 * Genera los apuntes resumidos de todo el temario una sola vez, al arrancar.
 */
@Service
public class NotesService {

    private final NotesOverview notes;

    public NotesService(CourseRepository repository) {
        List<ModuleNotes> modules = new ArrayList<>();
        int lessons = 0;
        int sections = 0;
        int index = 1;
        for (CourseModule m : repository.modules()) {
            List<LessonNotes> items = new ArrayList<>();
            for (Lesson l : m.lessons()) {
                boolean alreadySummary = "Repaso".equalsIgnoreCase(m.level()) && l.exercises().isEmpty();
                LessonSummarizer.Summary s = LessonSummarizer.summarize(l.title(), l.content(), alreadySummary);
                int minutes = Math.max(1, Math.round(s.words() / 180f));
                items.add(new LessonNotes(l.id(), l.title(), l.summary(), s.keywords(), s.sections(), minutes,
                        !l.exercises().isEmpty()));
                lessons++;
                sections += s.sections().size();
            }
            String slug = String.format("%02d-%s", index++, m.id());
            modules.add(new ModuleNotes(m.id(), slug, m.title(), m.description(), m.icon(), List.copyOf(items)));
        }
        this.notes = new NotesOverview(modules.size(), lessons, sections, List.copyOf(modules));
    }

    public NotesOverview notes() {
        return notes;
    }
}
