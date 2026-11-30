package com.aprendeaprogramar.course;

import java.util.ArrayList;
import java.util.List;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Genera el «esquema» de una solución: conserva la estructura (clases, métodos,
 * bucles, condiciones, try/catch) pero oculta las condiciones y sustituye cada
 * bloque de instrucciones por un comentario. Es una pista intermedia entre las
 * pistas de texto y la solución completa.
 */
public final class SolutionOutline {

    private static final Pattern DECLARATION = Pattern.compile(
            "^(package|import)\\b.*|^((public|private|protected|static|final|abstract|sealed)\\s+)*"
                    + "(class|interface|enum|record)\\b.*");
    private static final Pattern METHOD = Pattern.compile(
            "^((public|private|protected|static|final|abstract|synchronized)\\s+)*"
                    + "[\\w<>\\[\\],.? ]+\\s+\\w+\\s*\\([^;]*\\)\\s*(throws [\\w., ]+)?\\s*\\{?\\s*$");
    private static final Pattern CONTROL = Pattern.compile(
            "^(\\}\\s*)?(if|else if|while|for|switch|catch)\\s*\\(.*");
    private static final Pattern BARE_CONTROL = Pattern.compile(
            "^(\\}\\s*)?(else|do|try|finally)\\b\\s*\\{?\\s*(\\}.*)?$");
    private static final Pattern CASE = Pattern.compile("^(case\\b.*|default)\\s*(:|->).*");
    private static final Pattern NOT_A_METHOD = Pattern.compile("^(return|new|throw|else|if|while|for|switch)\\b.*");

    private SolutionOutline() {
    }

    public static String of(String solution) {
        if (solution == null || solution.isBlank()) {
            return "";
        }
        List<String> out = new ArrayList<>();
        boolean pendingStep = false;
        String pendingIndent = "";
        boolean inBlockComment = false;
        boolean sawBlank = false;
        for (String raw : solution.replace("\r\n", "\n").split("\n", -1)) {
            String line = raw.strip();
            String indent = raw.substring(0, raw.length() - raw.stripLeading().length());
            if (inBlockComment) {
                inBlockComment = !line.contains("*/");
                continue;
            }
            if (line.startsWith("/*")) {
                inBlockComment = !line.contains("*/");
                continue;
            }
            if (line.isEmpty()) {
                sawBlank = true;
                continue;
            }
            if (line.startsWith("//")) {
                continue;
            }
            String kept = structural(line);
            if (kept == null) {
                if (!pendingStep) {
                    pendingStep = true;
                    pendingIndent = indent;
                }
                continue;
            }
            if (pendingStep) {
                out.add(pendingIndent + "// …");
                pendingStep = false;
            }
            String last = out.isEmpty() ? "" : out.get(out.size() - 1).strip();
            // Varios «case» seguidos se resumen en uno: lo que importa es que hay un switch con casos.
            if (kept.startsWith("case …") && last.startsWith("case …")) {
                continue;
            }
            // Se conserva la separación entre bloques (imports, métodos) para que el esquema se lea bien.
            if (sawBlank && !kept.startsWith("}") && (last.equals("}") || last.startsWith("import")
                    || last.startsWith("package"))) {
                out.add("");
            }
            sawBlank = false;
            out.add(indent + kept);
        }
        if (pendingStep) {
            out.add(pendingIndent + "// …");
        }
        return String.join("\n", out) + "\n";
    }

    /** Devuelve la línea tal como debe aparecer en el esquema, o null si es una instrucción a ocultar. */
    private static String structural(String line) {
        if (line.matches("[{}();\\s]+")) {
            return line;
        }
        if (DECLARATION.matcher(line).matches()) {
            return line;
        }
        if (!NOT_A_METHOD.matcher(line).matches() && !line.contains("=") && METHOD.matcher(line).matches()) {
            return line;
        }
        Matcher c = CONTROL.matcher(line);
        if (c.matches()) {
            return hideCondition(line);
        }
        if (BARE_CONTROL.matcher(line).matches()) {
            return line;
        }
        if (CASE.matcher(line).matches()) {
            String head = line.substring(0, line.indexOf(line.contains("->") ? "->" : ":") + (line.contains("->") ? 2 : 1));
            String rest = line.substring(head.length()).strip();
            String shown = head.startsWith("case") ? "case …" + (head.endsWith("->") ? " ->" : ":") : head;
            return rest.isEmpty() ? shown : shown + " // …";
        }
        return null;
    }

    /** Sustituye el contenido del primer paréntesis por «…» conservando lo que va detrás ({, etc.). */
    private static String hideCondition(String line) {
        int open = line.indexOf('(');
        int depth = 0;
        for (int i = open; i < line.length(); i++) {
            char ch = line.charAt(i);
            if (ch == '(') {
                depth++;
            } else if (ch == ')' && --depth == 0) {
                String rest = line.substring(i + 1).strip();
                // Si tras la condición viene una instrucción en la misma línea, también se oculta.
                if (!rest.isEmpty() && !rest.equals("{") && !rest.equals(";")) {
                    rest = rest.startsWith("{") ? "{ … }" : "// …";
                }
                String head = line.substring(0, open).stripTrailing();
                return head + " (…)" + (rest.isEmpty() || rest.equals(";") ? rest : " " + rest);
            }
        }
        return line.substring(0, open).stripTrailing() + " (…)";
    }
}
