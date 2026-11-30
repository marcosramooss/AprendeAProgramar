package com.aprendeaprogramar.grading;

import com.aprendeaprogramar.grading.SubmissionDtos.SubmissionResult;
import com.aprendeaprogramar.grading.SubmissionDtos.SubmitRequest;

import jakarta.validation.Valid;

import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/exercises")
public class SubmissionController {

    private final GradingService grading;

    public SubmissionController(GradingService grading) {
        this.grading = grading;
    }

    @PostMapping("/{id}/submit")
    public SubmissionResult submit(@PathVariable String id, @Valid @RequestBody SubmitRequest request) {
        return grading.submit(id, request.code());
    }
}
