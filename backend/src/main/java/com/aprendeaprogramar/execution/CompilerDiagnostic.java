package com.aprendeaprogramar.execution;

/**
 * Error o aviso del compilador, con una pista en español para el alumno.
 */
public record CompilerDiagnostic(
        String severity,
        long line,
        long column,
        long endColumn,
        String code,
        String message,
        String hint) {
}
