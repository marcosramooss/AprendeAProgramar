package com.aprendeaprogramar.execution;

public class ExecutionBusyException extends RuntimeException {

    public ExecutionBusyException() {
        super("El servidor está ejecutando demasiados programas a la vez. Inténtalo de nuevo en unos segundos.");
    }
}
