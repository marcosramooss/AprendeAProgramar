package com.aprendeaprogramar.course;

import java.util.List;

import com.aprendeaprogramar.course.CourseDtos.CourseOverview;
import com.aprendeaprogramar.course.CourseDtos.Example;
import com.aprendeaprogramar.course.CourseDtos.ExerciseSummary;
import com.aprendeaprogramar.course.CourseDtos.ExerciseView;
import com.aprendeaprogramar.course.CourseDtos.LessonDetail;
import com.aprendeaprogramar.course.CourseDtos.LessonLink;
import com.aprendeaprogramar.course.CourseDtos.LessonSummary;
import com.aprendeaprogramar.course.CourseDtos.ModuleSummary;
import com.aprendeaprogramar.course.CourseDtos.Solution;

import org.springframework.stereotype.Service;

@Service
public class CourseService {

    private final CourseRepository repository;
    private final CourseOverview overview;

    public CourseService(CourseRepository repository) {
        this.repository = repository;
        this.overview = buildOverview();
    }

    public CourseOverview overview() {
        return overview;
    }

    public LessonDetail lesson(String id) {
        CourseRepository.LessonRef ref = repository.lesson(id)
                .orElseThrow(() -> new NotFoundException("No existe la lección '" + id + "'"));
        List<CourseRepository.LessonRef> all = repository.orderedLessons();
        int i = ref.globalIndex();
        LessonLink prev = i > 0 ? link(all.get(i - 1).lesson()) : null;
        LessonLink next = i < all.size() - 1 ? link(all.get(i + 1).lesson()) : null;
        Lesson l = ref.lesson();
        List<ExerciseView> exercises = l.exercises().stream().map(CourseService::view).toList();
        return new LessonDetail(l.id(), ref.module().id(), ref.module().title(), l.title(), l.summary(),
                l.minutes(), l.content(), l.quiz(), exercises, prev, next, i + 1, all.size());
    }

    public Solution solution(String exerciseId) {
        Exercise e = repository.exercise(exerciseId)
                .orElseThrow(() -> new NotFoundException("No existe el ejercicio '" + exerciseId + "'"))
                .exercise();
        return new Solution(e.id(), e.solution());
    }

    private static LessonLink link(Lesson l) {
        return new LessonLink(l.id(), l.title());
    }

    private static ExerciseView view(Exercise e) {
        List<Example> examples = e.tests().stream()
                .filter(t -> !t.hidden())
                .map(t -> new Example(t.name(), t.input(), t.expected()))
                .toList();
        int hidden = (int) e.tests().stream().filter(TestCase::hidden).count();
        List<CourseDtos.DataFile> files = e.files().entrySet().stream()
                .map(f -> new CourseDtos.DataFile(f.getKey(), f.getValue()))
                .toList();
        return new ExerciseView(e.id(), e.title(), e.difficulty(), e.xp(), e.statement(), e.starterCode(),
                e.hints(), examples, hidden, files);
    }

    private CourseOverview buildOverview() {
        int lessons = 0;
        int exercises = 0;
        int minutes = 0;
        List<ModuleSummary> modules = new java.util.ArrayList<>();
        for (CourseModule m : repository.modules()) {
            List<LessonSummary> ls = new java.util.ArrayList<>();
            for (Lesson l : m.lessons()) {
                lessons++;
                minutes += l.minutes();
                exercises += l.exercises().size();
                ls.add(new LessonSummary(l.id(), l.title(), l.summary(), l.minutes(), l.quiz().size(),
                        l.exercises().stream()
                                .map(e -> new ExerciseSummary(e.id(), e.title(), e.difficulty(), e.xp()))
                                .toList()));
            }
            modules.add(new ModuleSummary(m.id(), m.title(), m.description(), m.icon(), m.level(), List.copyOf(ls)));
        }
        return new CourseOverview("Java desde cero", lessons, exercises, minutes, List.copyOf(modules));
    }
}
