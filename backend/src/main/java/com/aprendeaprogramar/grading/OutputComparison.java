package com.aprendeaprogramar.grading;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;

import com.aprendeaprogramar.course.MatchMode;

/**
 * Explica en qué se diferencia la salida del programa de la esperada: compara
 * línea a línea con las mismas reglas que {@link OutputMatcher} y redacta un
 * resumen de la primera diferencia para que el alumno sepa qué corregir.
 */
public final class OutputComparison {

    /** Estado de cada línea comparada. */
    public enum LineState {
        /** Coincide. */
        OK,
        /** Hay línea en los dos lados pero no coinciden. */
        DIFF,
        /** El programa no muestra esta línea esperada. */
        MISSING,
        /** El programa muestra una línea que no se esperaba. */
        EXTRA
    }

    /**
     * Una fila de la comparación. {@code actualLine} es el número de línea (desde 1)
     * en la salida del programa, o 0 si no hay línea correspondiente.
     */
    public record LineCheck(String expected, String actual, int actualLine, LineState state) {
    }

    /** Comparación completa: resumen en castellano y filas línea a línea. */
    public record Result(String summary, List<LineCheck> lines) {
    }

    private static final int MAX_LINES = 60;

    private OutputComparison() {
    }

    public static Result compare(String actual, String expected, MatchMode mode) {
        return mode == MatchMode.CONTAINS ? contains(actual, expected) : exact(actual, expected);
    }

    private static Result exact(String actual, String expected) {
        List<String> exp = rawLines(expected, false);
        List<String> act = rawLines(actual, false);
        List<LineCheck> rows = new ArrayList<>();
        String summary = null;
        int n = Math.max(exp.size(), act.size());
        for (int i = 0; i < n && rows.size() < MAX_LINES; i++) {
            String e = i < exp.size() ? exp.get(i) : null;
            String a = i < act.size() ? act.get(i) : null;
            LineState state;
            if (e == null) {
                state = LineState.EXTRA;
            } else if (a == null) {
                state = LineState.MISSING;
            } else {
                state = OutputMatcher.lineEquals(a, e, false) ? LineState.OK : LineState.DIFF;
            }
            rows.add(new LineCheck(e, a, a == null ? 0 : i + 1, state));
            if (summary == null && state != LineState.OK) {
                summary = exactSummary(i + 1, e, a, state, exp.size(), act.size());
            }
        }
        return new Result(summary == null ? "La salida coincide." : summary, rows);
    }

    private static String exactSummary(int line, String e, String a, LineState state, int expCount, int actCount) {
        return switch (state) {
            case MISSING -> actCount == 0
                    ? "Tu programa no muestra nada. Se esperaban " + expCount + " línea(s)."
                    : "Tu programa termina antes de tiempo: muestra " + actCount + " línea(s) y se esperaban "
                            + expCount + ". Falta a partir de la línea " + line + ": «" + e + "».";
            case EXTRA -> "Sobra salida: a partir de la línea " + line + " tu programa muestra «" + a
                    + "», que no se esperaba. ¿Un println de más o un bucle que da una vuelta extra?";
            case DIFF -> "Línea " + line + ": se esperaba «" + e + "» y tu programa muestra «" + a + "»."
                    + detail(a, e);
            case OK -> "";
        };
    }

    /** Pista concreta sobre por qué dos líneas parecidas no coinciden. */
    private static String detail(String a, String e) {
        if (OutputMatcher.lineEquals(a, e, true)) {
            return " Solo cambian mayúsculas o tildes: en este ejercicio el texto debe ser exacto.";
        }
        String na = a.strip();
        String ne = e.strip();
        if (na.replace(" ", "").equalsIgnoreCase(ne.replace(" ", ""))) {
            return " La diferencia está en los espacios entre palabras o símbolos.";
        }
        if (na.startsWith(ne)) {
            return " Tu línea tiene texto de más al final: «" + na.substring(ne.length()).strip() + "».";
        }
        if (ne.startsWith(na)) {
            return " A tu línea le falta el final: «" + ne.substring(na.length()).strip() + "».";
        }
        return "";
    }

    private static Result contains(String actual, String expected) {
        List<String> exp = rawLines(expected, true);
        List<String> act = rawLines(actual, true);
        List<LineCheck> rows = new ArrayList<>();
        String summary = null;
        int from = 0;
        for (String e : exp) {
            if (rows.size() >= MAX_LINES) {
                break;
            }
            int found = -1;
            for (int j = from; j < act.size(); j++) {
                if (OutputMatcher.lineContains(act.get(j), e)) {
                    found = j;
                    break;
                }
            }
            if (found >= 0) {
                rows.add(new LineCheck(e, act.get(found), found + 1, LineState.OK));
                from = found + 1;
            } else {
                int earlier = -1;
                for (int j = 0; j < from && j < act.size(); j++) {
                    if (OutputMatcher.lineContains(act.get(j), e)) {
                        earlier = j;
                        break;
                    }
                }
                rows.add(new LineCheck(e, null, 0, LineState.MISSING));
                if (summary == null) {
                    if (act.isEmpty()) {
                        summary = "Tu programa no muestra nada. Debería mostrar, por ejemplo, «" + e + "».";
                    } else if (earlier >= 0) {
                        summary = "«" + e + "» aparece en tu salida, pero en otro orden: se esperaba después de «"
                                + act.get(from - 1) + "».";
                    } else {
                        summary = "En tu salida no aparece «" + e + "»." + closest(act, e);
                    }
                }
            }
        }
        return new Result(summary == null ? "La salida coincide." : summary, rows);
    }

    /** Busca la línea más parecida para orientar al alumno (por ejemplo, un número distinto). */
    private static String closest(List<String> act, String expected) {
        String best = null;
        int bestScore = 0;
        for (String a : act) {
            int score = commonWords(a, expected);
            if (score > bestScore) {
                bestScore = score;
                best = a;
            }
        }
        int words = expected.strip().split("\\s+").length;
        if (best == null || bestScore * 2 < words) {
            return " Revisa el texto, los cálculos y que se imprima el resultado.";
        }
        return " Lo más parecido que muestra tu programa es «" + best.strip()
                + "»: compara los dos textos (números, palabras, signos).";
    }

    private static int commonWords(String a, String b) {
        List<String> wa = Arrays.asList(OutputMatcher.normalizeLenient(a).split("\\s+"));
        int count = 0;
        for (String w : OutputMatcher.normalizeLenient(b).split("\\s+")) {
            if (!w.isBlank() && wa.contains(w)) {
                count++;
            }
        }
        return count;
    }

    /** Líneas tal cual (sin \r), quitando las vacías del final; en modo flexible, todas las vacías. */
    private static List<String> rawLines(String text, boolean dropEmpty) {
        String t = text == null ? "" : text.replace("\r\n", "\n").replace('\r', '\n');
        List<String> all = new ArrayList<>(Arrays.asList(t.split("\n", -1)));
        while (!all.isEmpty() && all.get(all.size() - 1).isBlank()) {
            all.remove(all.size() - 1);
        }
        if (dropEmpty) {
            all.removeIf(String::isBlank);
        }
        return all.stream().map(OutputComparison::stripEnd).toList();
    }

    private static String stripEnd(String s) {
        return s.stripTrailing();
    }
}
