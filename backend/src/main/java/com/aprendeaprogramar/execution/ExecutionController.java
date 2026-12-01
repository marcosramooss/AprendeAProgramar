package com.aprendeaprogramar.execution;

import java.util.Map;

import jakarta.validation.Valid;

import com.aprendeaprogramar.course.CourseRepository;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ExecutionController {

    private final JavaCodeRunner runner;
    private final CourseRepository repository;

    public ExecutionController(JavaCodeRunner runner, CourseRepository repository) {
        this.runner = runner;
        this.repository = repository;
    }

    @PostMapping("/run")
    public ExecutionResult run(@Valid @RequestBody RunRequest request) {
        Map<String, String> files = request.exerciseId() == null ? Map.of()
                : repository.exercise(request.exerciseId()).map(ref -> ref.exercise().files()).orElse(Map.of());
        return runner.compileAndRun(request.code(), request.stdin(), files);
    }

    /** Ejecución paso a paso: variables y salida en cada línea. */
    @PostMapping("/trace")
    public TraceResult trace(@Valid @RequestBody RunRequest request) {
        Map<String, String> files = request.exerciseId() == null ? Map.of()
                : repository.exercise(request.exerciseId()).map(ref -> ref.exercise().files()).orElse(Map.of());
        return runner.compileAndTrace(request.code(), request.stdin(), files);
    }
}
