package com.aprendeaprogramar.execution;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Petición de ejecución libre. Si se indica {@code exerciseId}, el programa se
 * ejecuta con los ficheros de datos de ese ejercicio (por ejemplo, alumnos.txt).
 */
public record RunRequest(
        @NotBlank(message = "El código no puede estar vacío")
        @Size(max = 50_000, message = "El código no puede superar 50.000 caracteres")
        String code,
        @Size(max = 20_000, message = "La entrada no puede superar 20.000 caracteres")
        String stdin,
        @Pattern(regexp = "[a-z0-9-]{1,80}", message = "Identificador de ejercicio no válido")
        String exerciseId) {

    public RunRequest(String code, String stdin) {
        this(code, stdin, null);
    }
}
