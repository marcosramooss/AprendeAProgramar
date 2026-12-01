package com.aprendeaprogramar.course;

/**
 * Copia para el motor del navegador (sin dependencias de Jackson) del enum del servidor.
 */
public enum MatchMode {
    CONTAINS,
    EXACT;

    public static MatchMode from(String value) {
        return value == null ? CONTAINS : MatchMode.valueOf(value.trim().toUpperCase());
    }
}
