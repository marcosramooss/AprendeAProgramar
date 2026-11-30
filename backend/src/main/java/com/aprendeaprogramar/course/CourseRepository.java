package com.aprendeaprogramar.course;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import com.fasterxml.jackson.databind.DeserializationFeature;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.dataformat.yaml.YAMLFactory;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Repository;

/**
 * Carga el temario desde los ficheros YAML de {@code classpath:course/} y lo
 * valida al arrancar.
 */
@Repository
public class CourseRepository {

    private static final Logger log = LoggerFactory.getLogger(CourseRepository.class);
    private static final String LOCATION = "classpath*:course/*.yml";

    private final List<CourseModule> modules;
    private final Map<String, LessonRef> lessons = new LinkedHashMap<>();
    private final Map<String, ExerciseRef> exercises = new LinkedHashMap<>();

    public record LessonRef(CourseModule module, Lesson lesson, int globalIndex) {
    }

    public record ExerciseRef(CourseModule module, Lesson lesson, Exercise exercise) {
    }

    public CourseRepository() {
        this(LOCATION);
    }

    CourseRepository(String location) {
        this.modules = load(location);
        index();
        log.info("Temario cargado: {} módulos, {} lecciones, {} ejercicios",
                modules.size(), lessons.size(), exercises.size());
    }

    private static List<CourseModule> load(String location) {
        ObjectMapper yaml = new ObjectMapper(new YAMLFactory())
                .configure(DeserializationFeature.FAIL_ON_UNKNOWN_PROPERTIES, true);
        try {
            Resource[] resources = new PathMatchingResourcePatternResolver().getResources(location);
            Arrays.sort(resources, Comparator.comparing(r -> String.valueOf(r.getFilename())));
            List<CourseModule> result = new ArrayList<>();
            for (Resource r : resources) {
                try (InputStream in = r.getInputStream()) {
                    result.add(yaml.readValue(in, CourseModule.class));
                } catch (IOException e) {
                    throw new IllegalStateException("Error leyendo " + r.getFilename() + ": " + e.getMessage(), e);
                }
            }
            return List.copyOf(result);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private void index() {
        Set<String> moduleIds = new HashSet<>();
        int position = 0;
        for (CourseModule m : modules) {
            require(m.id() != null && moduleIds.add(m.id()), "Id de módulo vacío o repetido: " + m.id());
            for (Lesson l : m.lessons()) {
                require(l.id() != null && !lessons.containsKey(l.id()), "Id de lección vacío o repetido: " + l.id());
                require(l.content() != null && !l.content().isBlank(), "La lección " + l.id() + " no tiene contenido");
                lessons.put(l.id(), new LessonRef(m, l, position++));
                for (QuizQuestion q : l.quiz()) {
                    require(q.options().size() >= 2 && q.answer() >= 0 && q.answer() < q.options().size(),
                            "Pregunta mal definida en " + l.id() + ": " + q.question());
                }
                for (Exercise e : l.exercises()) {
                    require(e.id() != null && !exercises.containsKey(e.id()), "Id de ejercicio vacío o repetido: " + e.id());
                    require(!e.tests().isEmpty(), "El ejercicio " + e.id() + " no tiene tests");
                    require(e.solution() != null && !e.solution().isBlank(), "El ejercicio " + e.id() + " no tiene solución");
                    exercises.put(e.id(), new ExerciseRef(m, l, e));
                }
            }
        }
    }

    private static void require(boolean condition, String message) {
        if (!condition) {
            throw new IllegalStateException("Temario inválido: " + message);
        }
    }

    public List<CourseModule> modules() {
        return modules;
    }

    public Optional<LessonRef> lesson(String id) {
        return Optional.ofNullable(lessons.get(id));
    }

    public Optional<ExerciseRef> exercise(String id) {
        return Optional.ofNullable(exercises.get(id));
    }

    public List<LessonRef> orderedLessons() {
        return List.copyOf(lessons.values());
    }

    public List<ExerciseRef> allExercises() {
        return List.copyOf(exercises.values());
    }
}
