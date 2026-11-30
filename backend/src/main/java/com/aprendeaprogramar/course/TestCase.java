package com.aprendeaprogramar.course;

import java.util.Map;

/**
 * Caso de prueba: entrada estándar, salida esperada y, opcionalmente, ficheros de
 * datos propios (se suman a los del ejercicio y, si se repite el nombre, ganan estos).
 */
public record TestCase(String name, String input, String expected, MatchMode match, boolean hidden,
        Map<String, String> files) {

    public TestCase {
        input = input == null ? "" : input;
        expected = expected == null ? "" : expected;
        match = match == null ? MatchMode.CONTAINS : match;
        files = files == null ? Map.of() : Map.copyOf(files);
    }

    public TestCase(String name, String input, String expected, MatchMode match, boolean hidden) {
        this(name, input, expected, match, hidden, null);
    }
}
