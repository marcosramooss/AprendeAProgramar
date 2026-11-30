package com.aprendeaprogramar.execution;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record RunRequest(
        @NotBlank(message = "El código no puede estar vacío")
        @Size(max = 50_000, message = "El código no puede superar 50.000 caracteres")
        String code,
        @Size(max = 20_000, message = "La entrada no puede superar 20.000 caracteres")
        String stdin) {
}
