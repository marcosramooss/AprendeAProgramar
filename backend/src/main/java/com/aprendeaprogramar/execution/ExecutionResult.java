package com.aprendeaprogramar.execution;

import java.util.List;

/**
 * Resultado de compilar y ejecutar un programa.
 */
public record ExecutionResult(
        ExecutionStatus status,
        List<CompilerDiagnostic> diagnostics,
        String stdout,
        String stderr,
        Integer exitCode,
        long timeMs,
        boolean truncated,
        String hint) {

    public static ExecutionResult compileError(List<CompilerDiagnostic> diagnostics, long timeMs) {
        return new ExecutionResult(ExecutionStatus.COMPILE_ERROR, diagnostics, "", "", null, timeMs, false,
                "El programa no compila. Corrige los errores marcados en el editor.");
    }
}
