package com.aprendeaprogramar.execution;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public class ExecutionController {

    private final JavaCodeRunner runner;

    public ExecutionController(JavaCodeRunner runner) {
        this.runner = runner;
    }

    @PostMapping("/run")
    public ExecutionResult run(@Valid @RequestBody RunRequest request) {
        return runner.compileAndRun(request.code(), request.stdin());
    }
}
