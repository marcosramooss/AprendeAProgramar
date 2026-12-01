package com.aprendeaprogramar.execution;

import java.util.List;

/**
 * Ejecución paso a paso: una instantánea por cada línea ejecutada del programa del alumno.
 */
public record TraceResult(
        ExecutionStatus status,
        List<CompilerDiagnostic> diagnostics,
        List<Step> steps,
        String stdout,
        String stderr,
        /** Se alcanzó el máximo de pasos: el resto del programa se ejecutó sin registrarlo. */
        boolean truncated,
        long timeMs,
        String hint) {

    /**
     * Un paso: la línea que está a punto de ejecutarse, la pila de llamadas (la más
     * reciente primero) y la salida mostrada hasta ese momento.
     */
    public record Step(int line, List<Frame> frames, String stdout, String exception) {
    }

    /** Un método en ejecución con sus variables visibles. */
    public record Frame(String method, String className, int line, List<Variable> variables) {
    }

    /**
     * Una variable. {@code value} es siempre un texto legible; {@code items} se rellena
     * para arrays y listas, {@code rows} para matrices y {@code fields} para objetos y mapas.
     */
    public record Variable(String name, String type, String value, List<String> items, List<List<String>> rows,
            List<Variable> fields) {

        static Variable simple(String name, String type, String value) {
            return new Variable(name, type, value, null, null, null);
        }
    }

    public static TraceResult compileError(List<CompilerDiagnostic> diagnostics) {
        return new TraceResult(ExecutionStatus.COMPILE_ERROR, diagnostics, List.of(), "", "", false, 0,
                "El programa no compila. Corrige los errores marcados en el editor.");
    }
}
