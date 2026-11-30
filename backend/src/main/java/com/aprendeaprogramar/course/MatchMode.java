package com.aprendeaprogramar.course;

import com.fasterxml.jackson.annotation.JsonCreator;

/**
 * Cómo se compara la salida del alumno con la esperada.
 */
public enum MatchMode {
    /** Cada línea esperada debe aparecer, en orden, dentro de la salida (ignora mensajes de petición de datos). */
    CONTAINS,
    /** La salida completa debe coincidir línea a línea. */
    EXACT;

    @JsonCreator
    public static MatchMode from(String value) {
        return value == null ? CONTAINS : MatchMode.valueOf(value.trim().toUpperCase());
    }
}
