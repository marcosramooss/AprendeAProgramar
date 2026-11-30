package com.aprendeaprogramar.grading;

import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;

import com.aprendeaprogramar.course.MatchMode;

/**
 * Compara la salida del programa con la esperada de forma tolerante con los
 * detalles que no importan al aprender: espacios, mayúsculas, tildes y separador
 * decimal (3,5 y 3.5 se consideran iguales).
 */
public final class OutputMatcher {

    private static final Pattern DECIMAL_COMMA = Pattern.compile("(\\d),(\\d)");
    private static final Pattern SPACES = Pattern.compile("[ \\t]+");
    private static final Pattern MARKS = Pattern.compile("\\p{M}+");

    private OutputMatcher() {
    }

    public static boolean matches(String actual, String expected, MatchMode mode) {
        List<String> exp = lines(expected, mode == MatchMode.CONTAINS);
        List<String> act = lines(actual, mode == MatchMode.CONTAINS);
        return switch (mode) {
            case EXACT -> act.equals(exp);
            case CONTAINS -> containsInOrder(act, exp);
        };
    }

    /**
     * Cada línea esperada debe aparecer, en orden, como fragmento de alguna línea
     * de la salida. Así no importa el texto con el que el programa pide los datos.
     */
    private static boolean containsInOrder(List<String> actual, List<String> expected) {
        int from = 0;
        for (String e : expected) {
            boolean found = false;
            while (from < actual.size()) {
                if (actual.get(from++).contains(e)) {
                    found = true;
                    break;
                }
            }
            if (!found) {
                return false;
            }
        }
        return true;
    }

    /** Si dos líneas sueltas coinciden con las reglas del modo exacto ({@code lenient=false}) o flexible. */
    static boolean lineEquals(String actual, String expected, boolean lenient) {
        return normalize(actual, lenient).equals(normalize(expected, lenient));
    }

    /** Si una línea de la salida contiene la esperada, con las reglas del modo CONTAINS. */
    static boolean lineContains(String actualLine, String expectedLine) {
        return normalize(actualLine, true).contains(normalize(expectedLine, true));
    }

    static String normalizeLenient(String line) {
        return normalize(line, true);
    }

    static List<String> lines(String text, boolean lenient) {
        String t = text == null ? "" : text.replace("\r\n", "\n").replace('\r', '\n');
        List<String> result = Arrays.stream(t.split("\n", -1))
                .map(l -> normalize(l, lenient))
                .toList();
        int end = result.size();
        while (end > 0 && result.get(end - 1).isEmpty()) {
            end--;
        }
        List<String> trimmed = result.subList(0, end);
        return lenient ? trimmed.stream().filter(l -> !l.isEmpty()).toList() : trimmed;
    }

    private static String normalize(String line, boolean lenient) {
        String l = SPACES.matcher(line.strip()).replaceAll(" ");
        l = DECIMAL_COMMA.matcher(l).replaceAll("$1.$2");
        if (lenient) {
            l = MARKS.matcher(Normalizer.normalize(l, Normalizer.Form.NFD)).replaceAll("");
            l = l.toLowerCase(Locale.ROOT);
        }
        return l;
    }
}
