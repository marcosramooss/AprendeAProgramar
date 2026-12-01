package aap.browser;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.PrintStream;
import java.lang.reflect.InvocationTargetException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.security.Permission;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

import com.aprendeaprogramar.course.MatchMode;
import com.aprendeaprogramar.execution.ErrorHints;
import com.aprendeaprogramar.execution.SourceAnalyzer;
import com.aprendeaprogramar.grading.OutputComparison;
import com.aprendeaprogramar.grading.OutputMatcher;

/**
 * Motor de ejecución para la versión sin servidor: se ejecuta dentro del navegador
 * con CheerpJ (una JVM en WebAssembly). Compila con javac, ejecuta el programa del
 * alumno con la entrada línea a línea y compara la salida, con las mismas reglas que
 * el servidor. Todos los métodos devuelven JSON para que los lea la web.
 */
public final class Motor {

    private static final Pattern USES_LECTURAS = Pattern.compile("\\bLecturas\\s*\\.");
    private static final Pattern DECLARES_LECTURAS = Pattern.compile(
            "\\b(?:class|interface|enum|record)\\s+Lecturas\\b");
    private static final Pattern SAFE_FILE_NAME = Pattern.compile("[\\p{L}\\p{N}_ -][\\p{L}\\p{N}_. -]{0,79}");
    private static final int MAX_OUTPUT = 64 * 1024;

    private static Path workDir;
    private static Path classesDir;
    private static String mainClass;
    private static int counter;

    private Motor() {
    }

    /** Compila el código. Devuelve {"ok", "diagnostics"}; el programa queda listo para {@link #ejecutar}. */
    public static String compilar(String source) {
        long start = System.nanoTime();
        try {
            mainClass = null;
            Path base = Files.createDirectories(Path.of(System.getProperty("java.io.tmpdir"), "aap"));
            if (workDir != null) {
                deleteRecursively(workDir);
            }
            workDir = Files.createDirectories(base.resolve("p" + (++counter)));
            Path srcDir = workDir.resolve("src");
            classesDir = Files.createDirectories(workDir.resolve("classes"));
            SourceAnalyzer.SourceInfo info = SourceAnalyzer.analyze(source);
            Path sourceFile = srcDir.resolve(info.relativePath());
            Files.createDirectories(sourceFile.getParent());
            Files.writeString(sourceFile, source);
            List<Path> sources = new ArrayList<>(List.of(sourceFile));
            String code = stripForSearch(source);
            if (USES_LECTURAS.matcher(code).find() && !DECLARES_LECTURAS.matcher(code).find()) {
                Path lecturas = sourceFile.resolveSibling("Lecturas.java");
                String header = info.packageName() == null ? "" : "package " + info.packageName() + ";\n";
                Files.writeString(lecturas, header + resource("/runtime/Lecturas.java"));
                sources.add(lecturas);
            }

            JavaCompiler compiler = ToolProvider.getSystemJavaCompiler();
            DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
            boolean ok;
            try (StandardJavaFileManager fm = compiler.getStandardFileManager(collector, Locale.ROOT,
                    StandardCharsets.UTF_8)) {
                List<String> options = List.of("-d", classesDir.toString(), "-encoding", "UTF-8", "-proc:none",
                        "-g", "-Xmaxerrs", "30");
                ok = compiler.getTask(null, fm, collector, options, null, fm.getJavaFileObjectsFromPaths(sources))
                        .call();
            }
            Json diags = Json.array();
            for (Diagnostic<? extends JavaFileObject> d : collector.getDiagnostics()) {
                if (d.getKind() == Diagnostic.Kind.NOTE) {
                    continue;
                }
                if (d.getSource() != null && !Path.of(d.getSource().toUri()).toAbsolutePath().normalize()
                        .equals(sourceFile.toAbsolutePath().normalize())) {
                    continue;
                }
                long col = Math.max(1, d.getColumnNumber());
                long endCol = col;
                if (d.getStartPosition() >= 0 && d.getEndPosition() > d.getStartPosition()) {
                    endCol = col + Math.min(80, d.getEndPosition() - d.getStartPosition());
                }
                diags.add(diagnostic(d.getKind() == Diagnostic.Kind.ERROR ? "ERROR" : "WARNING",
                        Math.max(1, d.getLineNumber()), col, endCol, d.getCode(), d.getMessage(Locale.ROOT),
                        ErrorHints.forCompilerCode(d.getCode())));
            }
            if (ok) {
                Instrumenter.instrument(classesDir);
                mainClass = findMainClass(info);
                if (mainClass == null) {
                    ok = false;
                    diags.add(diagnostic("ERROR", 1, 1, 1, "aap.no.main", "No se ha encontrado el método main.",
                            "Todo programa necesita: public static void main(String[] args) dentro de una clase."));
                }
            }
            return Json.object().put("ok", ok).put("diagnostics", diags)
                    .put("timeMs", (System.nanoTime() - start) / 1_000_000).toString();
        } catch (IOException | RuntimeException e) {
            return Json.object().put("ok", false).put("diagnostics", Json.array().add(diagnostic("ERROR", 1, 1, 1,
                    "aap.internal", "No se ha podido compilar en el navegador: " + e, null))).toString();
        }
    }

    /**
     * Ejecuta el último programa compilado. {@code ficheros} lleva los ficheros de datos
     * como «nombre\0contenido\0nombre\0contenido…».
     */
    public static String ejecutar(String stdin, String ficheros, int timeoutMs) {
        if (mainClass == null) {
            return Json.object().put("status", "COMPILE_ERROR").put("stdout", "").put("stderr", "")
                    .put("timeMs", 0).put("truncated", false).put("diagnostics", Json.array()).toString();
        }
        List<Path> written = new ArrayList<>();
        Path cwd = Path.of(System.getProperty("user.dir"));
        try {
            String[] parts = ficheros == null || ficheros.isEmpty() ? new String[0] : ficheros.split("\0", -1);
            for (int i = 0; i + 1 < parts.length; i += 2) {
                String name = parts[i];
                if (!SAFE_FILE_NAME.matcher(name).matches() || name.contains("..")) {
                    continue;
                }
                Path p = cwd.resolve(name);
                Files.writeString(p, parts[i + 1]);
                written.add(p);
            }
        } catch (IOException e) {
            // el programa avisará de que no encuentra el fichero
        }

        Limited out = new Limited();
        Limited err = new Limited();
        PrintStream oldOut = System.out;
        PrintStream oldErr = System.err;
        InputStream oldIn = System.in;
        SecurityManager oldSm = System.getSecurityManager();
        int[] exit = {0};
        boolean[] timedOut = {false};
        long start = System.nanoTime();
        boolean finished;
        try (URLClassLoader loader = new URLClassLoader(new URL[] {classesDir.toUri().toURL()},
                Motor.class.getClassLoader())) {
            System.setOut(new PrintStream(out, true, StandardCharsets.UTF_8));
            System.setErr(new PrintStream(err, true, StandardCharsets.UTF_8));
            System.setIn(new LineaALinea(new ByteArrayInputStream(stdinBytes(stdin))));
            installExitGuard();
            Class<?> cls = Class.forName(mainClass, true, loader);
            Method main = cls.getDeclaredMethod("main", String[].class);
            main.setAccessible(true);
            Thread t = new Thread(() -> {
                try {
                    main.invoke(null, (Object) new String[0]);
                } catch (InvocationTargetException e) {
                    Throwable cause = e.getCause();
                    if (cause instanceof Guard.TimeLimit) {
                        timedOut[0] = true;
                    } else if (cause instanceof ExitCalled ec) {
                        exit[0] = ec.status;
                    } else {
                        clean(cause);
                        System.err.print("Exception in thread \"main\" ");
                        cause.printStackTrace();
                        exit[0] = 1;
                    }
                } catch (ReflectiveOperationException e) {
                    System.err.println(e);
                    exit[0] = 1;
                }
            }, "main");
            t.setDaemon(true);
            Guard.start(timeoutMs);
            t.start();
            t.join(timeoutMs + 1000);
            finished = !t.isAlive() && !timedOut[0];
            if (t.isAlive()) {
                finished = false;
                stopThread(t);
            }
        } catch (Throwable e) {
            finished = true;
            exit[0] = 1;
            byte[] msg = ("Error al ejecutar: " + e).getBytes(StandardCharsets.UTF_8);
            err.write(msg, 0, msg.length);
        } finally {
            Guard.stop();
            System.setOut(oldOut);
            System.setErr(oldErr);
            System.setIn(oldIn);
            try {
                System.setSecurityManager(oldSm);
            } catch (RuntimeException ignored) {
                // no se puede restaurar: se queda el guardián, que solo impide System.exit
            }
            for (Path p : written) {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ignored) {
                    // se sobrescribirá en la próxima ejecución
                }
            }
        }
        long ms = (System.nanoTime() - start) / 1_000_000;
        String stdout = out.text();
        String stderr = err.text();
        Json r = Json.object().put("stdout", stdout).put("stderr", stderr).put("timeMs", ms)
                .put("truncated", out.truncated || err.truncated).put("diagnostics", Json.array());
        if (!finished) {
            return r.put("status", "TIMEOUT").put("exitCode", (Object) null)
                    .put("hint", ErrorHints.forTimeout(Math.max(1, timeoutMs / 1000))).toString();
        }
        String hint = exit[0] == 0 ? null : ErrorHints.forRuntime(stderr);
        return r.put("status", exit[0] == 0 ? "OK" : "RUNTIME_ERROR").put("exitCode", exit[0]).put("hint", hint)
                .toString();
    }

    /** Compara la salida con la esperada: {"matches", "comparison"?}. */
    public static String comparar(String actual, String expected, String mode) {
        MatchMode m = MatchMode.from(mode);
        boolean matches = OutputMatcher.matches(actual, expected, m);
        Json r = Json.object().put("matches", matches);
        if (!matches) {
            OutputComparison.Result c = OutputComparison.compare(actual, expected, m);
            Json lines = Json.array();
            for (OutputComparison.LineCheck l : c.lines()) {
                lines.add(Json.object().put("expected", l.expected()).put("actual", l.actual())
                        .put("actualLine", l.actualLine()).put("state", l.state().name()));
            }
            r.put("comparison", Json.object().put("summary", c.summary()).put("lines", lines));
        }
        return r.toString();
    }

    // ---------- Detalles ----------

    /** Error que sustituye a System.exit para no apagar la JVM del navegador. */
    private static final class ExitCalled extends SecurityException {
        private static final long serialVersionUID = 1L;
        final int status;

        ExitCalled(int status) {
            super("System.exit(" + status + ")");
            this.status = status;
        }
    }

    @SuppressWarnings("removal")
    private static void installExitGuard() {
        try {
            System.setSecurityManager(new SecurityManager() {
                @Override
                public void checkExit(int status) {
                    throw new ExitCalled(status);
                }

                @Override
                public void checkPermission(Permission perm) {
                    // todo permitido salvo salir
                }

                @Override
                public void checkPermission(Permission perm, Object context) {
                    // todo permitido salvo salir
                }
            });
        } catch (UnsupportedOperationException | SecurityException ignored) {
            // sin gestor de seguridad: System.exit cerraría la JVM del navegador
        }
    }

    @SuppressWarnings({"deprecation", "removal"})
    private static void stopThread(Thread t) {
        try {
            t.stop();
        } catch (UnsupportedOperationException | SecurityException ignored) {
            t.interrupt();
        }
    }

    private static byte[] stdinBytes(String stdin) {
        return (stdin == null ? "" : stdin).getBytes(StandardCharsets.UTF_8);
    }

    private static void clean(Throwable t) {
        StackTraceElement[] stack = t.getStackTrace();
        int end = stack.length;
        while (end > 0) {
            String c = stack[end - 1].getClassName();
            if (c.startsWith("aap.") || c.startsWith("java.lang.reflect.") || c.startsWith("jdk.internal.reflect.")
                    || c.startsWith("java.lang.Thread")) {
                end--;
            } else {
                break;
            }
        }
        t.setStackTrace(Arrays.copyOf(stack, end));
    }

    private static String findMainClass(SourceAnalyzer.SourceInfo info) throws IOException {
        List<String> candidates;
        try (Stream<Path> files = Files.walk(classesDir)) {
            candidates = files.filter(p -> p.toString().endsWith(".class"))
                    .map(p -> classesDir.relativize(p).toString())
                    .map(p -> p.substring(0, p.length() - 6).replace('/', '.').replace('\\', '.'))
                    .sorted(Comparator.comparing((String c) -> c.contains("$")).thenComparing(c -> c))
                    .toList();
        }
        String preferred = (info.packageName() == null ? "" : info.packageName() + ".")
                + info.fileName().replace(".java", "");
        List<String> ordered = new ArrayList<>();
        if (candidates.contains(preferred)) {
            ordered.add(preferred);
        }
        candidates.stream().filter(c -> !c.equals(preferred)).forEach(ordered::add);
        try (URLClassLoader loader = new URLClassLoader(new URL[] {classesDir.toUri().toURL()},
                Motor.class.getClassLoader())) {
            for (String name : ordered) {
                try {
                    Class<?> cls = Class.forName(name, false, loader);
                    Method main = cls.getDeclaredMethod("main", String[].class);
                    if (Modifier.isStatic(main.getModifiers()) && main.getReturnType() == void.class) {
                        return name;
                    }
                } catch (ReflectiveOperationException | LinkageError ignored) {
                    // no es la clase principal
                }
            }
        }
        return null;
    }

    /** Quita comentarios y cadenas para buscar «Lecturas.» solo en código. */
    private static String stripForSearch(String src) {
        return src.replaceAll("(?s)/\\*.*?\\*/", " ").replaceAll("//[^\n]*", " ")
                .replaceAll("\"(?:\\\\.|[^\"\\\\])*\"", "\"\"");
    }

    private static String resource(String path) throws IOException {
        try (InputStream in = Motor.class.getResourceAsStream(path)) {
            if (in == null) {
                throw new IOException("Falta el recurso " + path);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static Json diagnostic(String severity, long line, long col, long endCol, String code, String message,
            String hint) {
        return Json.object().put("severity", severity).put("line", line).put("column", col).put("endColumn", endCol)
                .put("code", code).put("message", message).put("hint", hint);
    }

    private static void deleteRecursively(Path dir) {
        if (!Files.exists(dir)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).map(Path::toFile).forEach(File::delete);
        } catch (IOException ignored) {
            // no importa: es temporal
        }
    }

    /** Salida limitada para que un bucle que imprime sin parar no agote la memoria. */
    private static final class Limited extends OutputStream {
        private final ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        boolean truncated;

        @Override
        public synchronized void write(int b) {
            if (buffer.size() < MAX_OUTPUT) {
                buffer.write(b);
            } else {
                truncated = true;
            }
        }

        @Override
        public synchronized void write(byte[] b, int off, int len) {
            int room = MAX_OUTPUT - buffer.size();
            if (room > 0) {
                buffer.write(b, off, Math.min(room, len));
            }
            if (len > room) {
                truncated = true;
            }
        }

        synchronized String text() {
            return buffer.toString(StandardCharsets.UTF_8).replace("\r\n", "\n");
        }
    }

    /** System.in que entrega la entrada línea a línea, como en el servidor. */
    private static final class LineaALinea extends InputStream {
        private final InputStream in;

        LineaALinea(InputStream in) {
            this.in = in;
        }

        @Override
        public int read() throws IOException {
            return in.read();
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (len == 0) {
                return 0;
            }
            int n = 0;
            while (n < len) {
                int c = in.read();
                if (c < 0) {
                    return n == 0 ? -1 : n;
                }
                b[off + n++] = (byte) c;
                if (c == '\n') {
                    break;
                }
            }
            return n;
        }

        @Override
        public int available() {
            return 0;
        }
    }
}
