package com.aprendeaprogramar.notes;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import com.aprendeaprogramar.notes.NoteDtos.NoteSection;

/**
 * Resume automáticamente el Markdown de una lección. Por cada apartado (##)
 * conserva lo que hace falta para estudiar: la idea principal, los puntos de
 * las listas, la sintaxis (primer bloque de código Java), las tablas de
 * referencia y los avisos (citas). Descarta explicaciones largas y salidas de
 * ejemplo repetidas.
 */
public final class LessonSummarizer {

    private static final int MAX_LEAD_CHARS = 260;
    private static final int MAX_BULLETS = 8;
    private static final int MAX_CODE_LINES = 22;
    private static final Pattern SENTENCE_END = Pattern.compile("(?<=[.:!?])\\s+(?=[A-ZÁÉÍÓÚÑ¿¡`(])");

    private LessonSummarizer() {
    }

    public record Summary(List<NoteSection> sections, List<String> keywords, int words) {
    }

    private enum Kind { PARAGRAPH, LIST, CODE, TABLE, QUOTE, HEADING3 }

    private record Block(Kind kind, List<String> lines, String lang) {
    }

    private record RawSection(String title, List<Block> blocks) {
    }

    public static Summary summarize(String lessonTitle, String markdown) {
        return summarize(lessonTitle, markdown, false);
    }

    /**
     * @param full si es {@code true} conserva cada apartado completo (para
     *             lecciones que ya son un resumen, como la chuleta del examen).
     */
    public static Summary summarize(String lessonTitle, String markdown, boolean full) {
        List<RawSection> raw = split(lessonTitle, markdown == null ? "" : markdown);
        List<NoteSection> sections = new ArrayList<>();
        Set<String> usedIds = new LinkedHashSet<>();
        int words = 0;
        for (RawSection s : raw) {
            String md = full ? render(s) : summarizeSection(s);
            if (md.isBlank()) {
                continue;
            }
            words += md.split("\\s+").length;
            sections.add(new NoteSection(uniqueSlug(s.title(), usedIds), s.title(), md));
        }
        return new Summary(List.copyOf(sections), keywords(markdown), words);
    }

    private static List<RawSection> split(String lessonTitle, String markdown) {
        List<RawSection> sections = new ArrayList<>();
        String title = "Introducción";
        List<String> current = new ArrayList<>();
        for (String line : markdown.split("\n", -1)) {
            if (line.startsWith("## ")) {
                if (current.stream().anyMatch(l -> !l.isBlank())) {
                    sections.add(new RawSection(title, parseBlocks(current)));
                }
                title = line.substring(3).trim();
                current = new ArrayList<>();
            } else {
                current.add(line);
            }
        }
        if (current.stream().anyMatch(l -> !l.isBlank())) {
            sections.add(new RawSection(title, parseBlocks(current)));
        }
        if (!sections.isEmpty() && "Introducción".equals(sections.get(0).title()) && sections.size() == 1) {
            sections.set(0, new RawSection(lessonTitle, sections.get(0).blocks()));
        }
        return sections;
    }

    private static List<Block> parseBlocks(List<String> lines) {
        List<Block> blocks = new ArrayList<>();
        int i = 0;
        while (i < lines.size()) {
            String line = lines.get(i);
            String trimmed = line.strip();
            if (trimmed.isEmpty()) {
                i++;
            } else if (trimmed.startsWith("```")) {
                String lang = trimmed.substring(3).trim();
                List<String> code = new ArrayList<>();
                i++;
                while (i < lines.size() && !lines.get(i).strip().startsWith("```")) {
                    code.add(lines.get(i));
                    i++;
                }
                i++;
                blocks.add(new Block(Kind.CODE, code, lang.isEmpty() ? "text" : lang));
            } else if (trimmed.startsWith("|")) {
                List<String> table = new ArrayList<>();
                while (i < lines.size() && lines.get(i).strip().startsWith("|")) {
                    table.add(lines.get(i).strip());
                    i++;
                }
                blocks.add(new Block(Kind.TABLE, table, null));
            } else if (trimmed.startsWith(">")) {
                List<String> quote = new ArrayList<>();
                while (i < lines.size() && lines.get(i).strip().startsWith(">")) {
                    quote.add(lines.get(i).strip().replaceFirst("^>\\s?", ""));
                    i++;
                }
                blocks.add(new Block(Kind.QUOTE, quote, null));
            } else if (trimmed.startsWith("### ")) {
                blocks.add(new Block(Kind.HEADING3, List.of(trimmed.substring(4).trim()), null));
                i++;
            } else if (isListItem(trimmed)) {
                List<String> items = new ArrayList<>();
                while (i < lines.size() && !lines.get(i).isBlank()
                        && (isListItem(lines.get(i).strip()) || lines.get(i).startsWith("  "))) {
                    String l = lines.get(i).strip();
                    if (isListItem(l)) {
                        items.add(l.replaceFirst("^([-*]|\\d+\\.)\\s+", ""));
                    } else if (!items.isEmpty()) {
                        items.set(items.size() - 1, items.get(items.size() - 1) + " " + l);
                    }
                    i++;
                }
                blocks.add(new Block(Kind.LIST, items, null));
            } else {
                List<String> para = new ArrayList<>();
                while (i < lines.size() && !lines.get(i).isBlank() && !startsBlock(lines.get(i).strip())) {
                    para.add(lines.get(i).strip());
                    i++;
                }
                blocks.add(new Block(Kind.PARAGRAPH, List.of(String.join(" ", para)), null));
            }
        }
        return blocks;
    }

    private static boolean isListItem(String l) {
        return l.matches("^([-*]|\\d+\\.)\\s+.*");
    }

    private static boolean startsBlock(String l) {
        return l.startsWith("```") || l.startsWith("|") || l.startsWith(">") || l.startsWith("#") || isListItem(l);
    }

    private static String summarizeSection(RawSection section) {
        StringBuilder md = new StringBuilder();
        boolean leadDone = false;
        boolean javaShown = false;
        int bullets = 0;
        String pendingH3 = null;

        for (Block b : section.blocks()) {
            switch (b.kind()) {
                case PARAGRAPH -> {
                    if (!leadDone) {
                        md.append(shorten(b.lines().get(0))).append("\n\n");
                        leadDone = true;
                    }
                }
                case LIST -> {
                    for (String item : b.lines()) {
                        if (bullets >= MAX_BULLETS) {
                            break;
                        }
                        md.append("- ").append(firstSentence(item)).append('\n');
                        bullets++;
                    }
                    md.append('\n');
                }
                case CODE -> {
                    boolean java = "java".equals(b.lang());
                    if (java && !javaShown) {
                        if (pendingH3 != null) {
                            md.append("**").append(pendingH3).append("**\n\n");
                            pendingH3 = null;
                        }
                        md.append("```java\n").append(clipCode(b.lines())).append("\n```\n\n");
                        javaShown = true;
                    } else if (!java && isDiagram(b.lines())) {
                        md.append("```text\n").append(String.join("\n", b.lines())).append("\n```\n\n");
                    }
                }
                case TABLE -> md.append(String.join("\n", b.lines())).append("\n\n");
                case QUOTE -> md.append("> ").append(firstSentences(String.join(" ", b.lines()), 2)).append("\n\n");
                case HEADING3 -> pendingH3 = b.lines().get(0);
            }
        }
        return md.toString().replaceAll("\n{3,}", "\n\n").strip();
    }

    private static boolean isDiagram(List<String> lines) {
        return lines.size() <= 14 && lines.stream().anyMatch(l -> l.contains("──") || l.contains("├") || l.contains("▶"));
    }

    private static String render(RawSection section) {
        StringBuilder md = new StringBuilder();
        for (Block b : section.blocks()) {
            switch (b.kind()) {
                case PARAGRAPH -> md.append(b.lines().get(0)).append("\n\n");
                case LIST -> {
                    b.lines().forEach(item -> md.append("- ").append(item).append('\n'));
                    md.append('\n');
                }
                case CODE -> md.append("```").append(b.lang()).append('\n').append(String.join("\n", b.lines()))
                        .append("\n```\n\n");
                case TABLE -> md.append(String.join("\n", b.lines())).append("\n\n");
                case QUOTE -> md.append("> ").append(String.join(" ", b.lines())).append("\n\n");
                case HEADING3 -> md.append("### ").append(b.lines().get(0)).append("\n\n");
            }
        }
        return md.toString().strip();
    }

    private static String clipCode(List<String> lines) {
        int start = 0;
        int end = lines.size();
        while (start < end && lines.get(start).isBlank()) {
            start++;
        }
        while (end > start && lines.get(end - 1).isBlank()) {
            end--;
        }
        List<String> body = lines.subList(start, end);
        if (body.size() <= MAX_CODE_LINES) {
            return String.join("\n", body);
        }
        return String.join("\n", body.subList(0, MAX_CODE_LINES)) + "\n// …";
    }

    private static String shorten(String paragraph) {
        String s = firstSentences(paragraph, 2);
        if (s.length() > MAX_LEAD_CHARS) {
            s = firstSentence(paragraph);
        }
        return s;
    }

    private static String firstSentence(String text) {
        return firstSentences(text, 1);
    }

    private static String firstSentences(String text, int count) {
        String t = text.strip();
        if (t.contains("`")) {
            String[] parts = splitOutsideCode(t);
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < parts.length && i < count; i++) {
                sb.append(i > 0 ? " " : "").append(parts[i]);
            }
            return sb.toString();
        }
        String[] parts = SENTENCE_END.split(t);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < parts.length && i < count; i++) {
            sb.append(i > 0 ? " " : "").append(parts[i]);
        }
        return sb.toString();
    }

    /** Divide en frases sin cortar dentro de fragmentos de código en línea. */
    private static String[] splitOutsideCode(String t) {
        List<String> out = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        boolean inCode = false;
        for (int i = 0; i < t.length(); i++) {
            char c = t.charAt(i);
            cur.append(c);
            if (c == '`') {
                inCode = !inCode;
            } else if (!inCode && (c == '.' || c == '!' || c == '?' || c == ':') && i + 2 < t.length()
                    && t.charAt(i + 1) == ' ' && Character.isUpperCase(t.charAt(i + 2))) {
                out.add(cur.toString().strip());
                cur.setLength(0);
            }
        }
        if (!cur.isEmpty()) {
            out.add(cur.toString().strip());
        }
        return out.toArray(String[]::new);
    }

    private static final Pattern INLINE_CODE = Pattern.compile("`([A-Za-z_][\\w.]*(?:\\(\\))?)`");
    private static final Set<String> TRIVIAL = Set.of("int", "double", "String", "true", "false", "null", "a", "b",
            "c", "i", "n", "x", "y", "e", "s", "main", "println", "print", "System.out.println", "nota", "edad",
            "num", "precio", "saldo", "nombre", "texto");

    /**
     * Conceptos clave: identificadores de Java que aparecen en el código en línea
     * de la lección, ordenados por frecuencia.
     */
    private static List<String> keywords(String markdown) {
        String md = markdown == null ? "" : markdown;
        java.util.Map<String, Integer> freq = new java.util.LinkedHashMap<>();
        Matcher c = INLINE_CODE.matcher(md);
        while (c.find()) {
            String k = c.group(1);
            if (!TRIVIAL.contains(k) && k.length() > 1) {
                freq.merge(k, 1, Integer::sum);
            }
        }
        List<String> result = new ArrayList<>(freq.entrySet().stream()
                .sorted((a, b) -> b.getValue() - a.getValue())
                .map(java.util.Map.Entry::getKey)
                .limit(8)
                .toList());
        return List.copyOf(result);
    }

    static String slug(String text) {
        String s = Normalizer.normalize(text, Normalizer.Form.NFD).replaceAll("\\p{M}+", "");
        s = s.toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9]+", "-").replaceAll("(^-|-$)", "");
        return s.isEmpty() ? "seccion" : s;
    }

    private static String uniqueSlug(String title, Set<String> used) {
        String base = slug(title);
        String candidate = base;
        int n = 2;
        while (!used.add(candidate)) {
            candidate = base + "-" + n++;
        }
        return candidate;
    }
}
