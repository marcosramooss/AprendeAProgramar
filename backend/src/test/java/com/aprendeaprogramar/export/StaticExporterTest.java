package com.aprendeaprogramar.export;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;

import com.aprendeaprogramar.course.CourseRepository;
import com.aprendeaprogramar.course.CourseService;
import com.aprendeaprogramar.notes.NotesService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.ConfigurableApplicationContext;

@SpringBootTest
class StaticExporterTest {

    @Autowired
    CourseService courses;
    @Autowired
    CourseRepository repository;
    @Autowired
    NotesService notes;
    @Autowired
    ObjectMapper mapper;
    @Autowired
    ConfigurableApplicationContext context;

    @Test
    void exportaTemarioLeccionesYPruebasParaLaVersionSinServidor(@TempDir Path dir) throws Exception {
        int exercises = new StaticExporter(courses, repository, notes, mapper, context).exportTo(dir);

        assertThat(exercises).isEqualTo(repository.allExercises().size());
        assertThat(dir.resolve("api/course.json")).exists();
        assertThat(dir.resolve("api/notes.json")).exists();
        try (var lessons = Files.list(dir.resolve("api/lessons"))) {
            assertThat(lessons.count()).isEqualTo(repository.orderedLessons().size());
        }
        JsonNode tests = mapper.readTree(dir.resolve("api/exercises/hola-mundo-1/tests.json").toFile());
        assertThat(tests.get("tests").get(0).get("expected").asText()).isEqualTo("¡Hola, mundo!");
        assertThat(tests.get("tests").get(0).get("match").asText()).isEqualTo("EXACT");
        assertThat(dir.resolve("api/exercises/hola-mundo-1/outline.json")).exists();
    }
}
