package com.aprendeaprogramar.export;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;

import com.aprendeaprogramar.course.CourseRepository;
import com.aprendeaprogramar.course.CourseService;
import com.aprendeaprogramar.course.Exercise;
import com.aprendeaprogramar.course.SolutionOutline;
import com.aprendeaprogramar.course.TestCase;
import com.aprendeaprogramar.notes.NotesService;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.stereotype.Component;

/**
 * Exporta el temario como ficheros JSON estáticos para la versión sin servidor (GitHub
 * Pages), donde el código se compila y corrige en el navegador. Se activa con
 * {@code --aap.export.dir=<carpeta>}: escribe los ficheros y cierra la aplicación.
 *
 * <p>La versión estática incluye las pruebas ocultas (las necesita el navegador para
 * corregir), así que quien mire el código de la página puede verlas.
 */
@Component
@ConditionalOnProperty("aap.export.dir")
public class StaticExporter implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(StaticExporter.class);

    /** Pruebas de un ejercicio, para corregir en el navegador. */
    public record ExerciseTests(String exerciseId, int xp, Map<String, String> files, List<BrowserTest> tests) {
    }

    public record BrowserTest(String name, String input, String expected, String match, boolean hidden,
            Map<String, String> files) {
    }

    private final CourseService courses;
    private final CourseRepository repository;
    private final NotesService notes;
    private final ObjectMapper mapper;
    private final ConfigurableApplicationContext context;

    public StaticExporter(CourseService courses, CourseRepository repository, NotesService notes, ObjectMapper mapper,
            ConfigurableApplicationContext context) {
        this.courses = courses;
        this.repository = repository;
        this.notes = notes;
        this.mapper = mapper;
        this.context = context;
    }

    @Override
    public void run(ApplicationArguments args) throws IOException {
        Path dir = Path.of(context.getEnvironment().getRequiredProperty("aap.export.dir")).toAbsolutePath();
        exportTo(dir);
        System.exit(SpringApplication.exit(context, () -> 0));
    }

    /** Escribe el temario en {@code dir}/api. Devuelve cuántos ejercicios se exportaron. */
    public int exportTo(Path dir) throws IOException {
        Path api = dir.resolve("api");
        write(api.resolve("course.json"), courses.overview());
        write(api.resolve("notes.json"), notes.notes());
        int lessons = 0;
        for (CourseRepository.LessonRef ref : repository.orderedLessons()) {
            write(api.resolve("lessons").resolve(ref.lesson().id() + ".json"), courses.lesson(ref.lesson().id()));
            lessons++;
        }
        int exercises = 0;
        for (CourseRepository.ExerciseRef ref : repository.allExercises()) {
            Exercise e = ref.exercise();
            Path base = api.resolve("exercises").resolve(e.id());
            var solution = courses.solution(e.id());
            write(base.resolve("solution.json"), solution);
            write(base.resolve("outline.json"), Map.of("exerciseId", e.id(), "code", SolutionOutline.of(solution.code())));
            List<BrowserTest> tests = e.tests().stream()
                    .map((TestCase t) -> new BrowserTest(t.name(), t.input(), t.expected(), t.match().name(),
                            t.hidden(), t.files()))
                    .toList();
            write(base.resolve("tests.json"), new ExerciseTests(e.id(), e.xp(), new LinkedHashMap<>(e.files()), tests));
            exercises++;
        }
        log.info("Temario exportado en {}: {} lecciones y {} ejercicios", dir, lessons, exercises);
        return exercises;
    }

    private void write(Path file, Object value) throws IOException {
        Files.createDirectories(Objects.requireNonNull(file.getParent()));
        mapper.writeValue(file.toFile(), value);
    }
}
