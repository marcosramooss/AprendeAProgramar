package com.aprendeaprogramar.execution;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Extrae del código fuente el paquete y la clase pública para poder guardar el
 * fichero con la ruta y el nombre que exige javac.
 */
public final class SourceAnalyzer {

    private static final Pattern PACKAGE = Pattern.compile(
            "\\bpackage\\s+([A-Za-z_$][\\w$]*(?:\\s*\\.\\s*[A-Za-z_$][\\w$]*)*)\\s*;");

    private static final Pattern PUBLIC_TYPE = Pattern.compile(
            "\\bpublic\\s+(?:(?:final|abstract|sealed|non-sealed|strictfp|static)\\s+)*"
                    + "(?:class|interface|enum|record|@interface)\\s+([A-Za-z_$][\\w$]*)");

    private SourceAnalyzer() {
    }

    public record SourceInfo(String packageName, String fileName) {

        public String relativePath() {
            String dir = packageName == null ? "" : packageName.replace('.', '/') + "/";
            return dir + fileName;
        }
    }

    public static SourceInfo analyze(String source) {
        String code = stripCommentsAndLiterals(source);
        String pkg = null;
        Matcher pm = PACKAGE.matcher(code);
        if (pm.find()) {
            pkg = pm.group(1).replaceAll("\\s+", "");
        }
        String fileName = publicTopLevelType(code).orElse("Main") + ".java";
        return new SourceInfo(pkg, fileName);
    }

    /**
     * Devuelve el primer tipo público declarado a nivel superior (profundidad de
     * llaves 0).
     */
    private static Optional<String> publicTopLevelType(String code) {
        Matcher m = PUBLIC_TYPE.matcher(code);
        while (m.find()) {
            if (braceDepth(code, m.start()) == 0) {
                return Optional.of(m.group(1));
            }
        }
        return Optional.empty();
    }

    private static int braceDepth(String code, int end) {
        int depth = 0;
        for (int i = 0; i < end; i++) {
            char c = code.charAt(i);
            if (c == '{') {
                depth++;
            } else if (c == '}') {
                depth--;
            }
        }
        return depth;
    }

    /**
     * Sustituye comentarios, cadenas y caracteres por espacios conservando las
     * posiciones, para que las expresiones regulares no encuentren falsos positivos.
     */
    static String stripCommentsAndLiterals(String src) {
        StringBuilder out = new StringBuilder(src.length());
        int i = 0;
        int n = src.length();
        while (i < n) {
            char c = src.charAt(i);
            char next = i + 1 < n ? src.charAt(i + 1) : '\0';
            if (c == '/' && next == '/') {
                while (i < n && src.charAt(i) != '\n') {
                    out.append(' ');
                    i++;
                }
            } else if (c == '/' && next == '*') {
                out.append("  ");
                i += 2;
                while (i < n && !(src.charAt(i) == '*' && i + 1 < n && src.charAt(i + 1) == '/')) {
                    out.append(src.charAt(i) == '\n' ? '\n' : ' ');
                    i++;
                }
                if (i < n) {
                    out.append("  ");
                    i += 2;
                }
            } else if (c == '"' && src.startsWith("\"\"\"", i)) {
                out.append("   ");
                i += 3;
                while (i < n && !src.startsWith("\"\"\"", i)) {
                    out.append(src.charAt(i) == '\n' ? '\n' : ' ');
                    i++;
                }
                if (i < n) {
                    out.append("   ");
                    i += 3;
                }
            } else if (c == '"' || c == '\'') {
                char quote = c;
                out.append(' ');
                i++;
                while (i < n && src.charAt(i) != quote && src.charAt(i) != '\n') {
                    if (src.charAt(i) == '\\' && i + 1 < n) {
                        out.append(' ');
                        i++;
                    }
                    out.append(' ');
                    i++;
                }
                if (i < n) {
                    out.append(src.charAt(i) == '\n' ? '\n' : ' ');
                    i++;
                }
            } else {
                out.append(c);
                i++;
            }
        }
        return out.toString();
    }
}
