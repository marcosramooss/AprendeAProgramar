package com.aprendeaprogramar.grading;

import java.util.List;

import com.aprendeaprogramar.execution.CompilerDiagnostic;
import com.aprendeaprogramar.execution.ExecutionStatus;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class SubmissionDtos {

    private SubmissionDtos() {
    }

    public record SubmitRequest(
            @NotBlank(message = "El código no puede estar vacío")
            @Size(max = 50_000, message = "El código no puede superar 50.000 caracteres")
            String code) {
    }

    public record TestResult(
            int index,
            String name,
            boolean hidden,
            boolean passed,
            ExecutionStatus status,
            String input,
            String expected,
            String actual,
            String stderr,
            String hint,
            long timeMs,
            /** Comparación línea a línea; solo en pruebas visibles que fallan por la salida. */
            OutputComparison.Result comparison) {
    }

    public record SubmissionResult(
            String exerciseId,
            boolean passed,
            int passedCount,
            int total,
            int xp,
            ExecutionStatus status,
            List<CompilerDiagnostic> diagnostics,
            List<TestResult> results) {
    }
}
