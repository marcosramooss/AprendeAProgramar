package com.aprendeaprogramar.execution;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.lang.reflect.Method;
import java.lang.reflect.Modifier;
import java.net.URL;
import java.net.URLClassLoader;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Objects;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.Semaphore;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.regex.Pattern;
import java.util.stream.Stream;

import javax.tools.Diagnostic;
import javax.tools.DiagnosticCollector;
import javax.tools.JavaCompiler;
import javax.tools.JavaFileObject;
import javax.tools.StandardJavaFileManager;
import javax.tools.ToolProvider;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;

/**
 * Compila el código del alumno con javac (en memoria del proceso del servidor) y
 * lo ejecuta en una JVM hija aislada, con límite de tiempo, memoria y salida.
 */
@Service
public class JavaCodeRunner {

    private static final Logger log = LoggerFactory.getLogger(JavaCodeRunner.class);

    /** Uso de la clase de utilidades Lecturas (Lecturas.leerEntero(...), etc.). */
    private static final Pattern USES_LECTURAS = Pattern.compile("\\bLecturas\\s*\\.");
    /** El propio programa ya declara su clase Lecturas: no se añade la nuestra. */
    private static final Pattern DECLARES_LECTURAS = Pattern.compile(
            "\\b(?:class|interface|enum|record)\\s+Lecturas\\b");
    /** Nombres de fichero de datos permitidos: sin rutas, sin ocultos. */
    private static final Pattern SAFE_FILE_NAME = Pattern.compile("[\\p{L}\\p{N}_ -][\\p{L}\\p{N}_. -]{0,79}");

    private final ExecutionProperties props;
    private final Semaphore slots;
    private final JavaCompiler compiler;
    private final Path javaBinary;
    private final String lecturasSource;

    public JavaCodeRunner(ExecutionProperties props) {
        this.props = props;
        this.slots = new Semaphore(props.maxConcurrent(), true);
        this.compiler = ToolProvider.getSystemJavaCompiler();
        if (compiler == null) {
            throw new IllegalStateException("No se encuentra javac: el servidor debe ejecutarse con un JDK, no con un JRE.");
        }
        this.javaBinary = Path.of(System.getProperty("java.home"), "bin", "java");
        this.lecturasSource = loadResource("/runtime/Lecturas.java");
        this.launcherDir = compileLauncher();
    }

    private static final String LAUNCHER = "aap.runtime.Lanzador";
    private final Path launcherDir;

    /**
     * Compila una sola vez el lanzador que hace que System.in entregue la entrada
     * línea a línea (como una consola) a los programas de los alumnos.
     */
    private Path compileLauncher() {
        try {
            Path dir = Files.createTempDirectory("aap-lanzador-");
            Path src = dir.resolve("src").resolve("Lanzador.java");
            Path out = dir.resolve("classes");
            Files.createDirectories(Objects.requireNonNull(src.getParent()));
            Files.createDirectories(out);
            Files.writeString(src, loadResource("/runtime/Lanzador.java"), StandardCharsets.UTF_8);
            DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
            try (StandardJavaFileManager fm = compiler.getStandardFileManager(collector, Locale.ROOT, StandardCharsets.UTF_8)) {
                boolean ok = compiler.getTask(null, fm, collector,
                        List.of("-d", out.toString(), "-encoding", "UTF-8", "-proc:none"), null,
                        fm.getJavaFileObjectsFromPaths(List.of(src))).call();
                if (!ok) {
                    throw new IllegalStateException("No se ha podido compilar el lanzador: " + collector.getDiagnostics());
                }
            }
            Runtime.getRuntime().addShutdownHook(new Thread(() -> deleteRecursively(dir)));
            return out;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    private static String loadResource(String path) {
        try (InputStream in = Objects.requireNonNull(JavaCodeRunner.class.getResourceAsStream(path), path)) {
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * Programa ya compilado en un directorio temporal. Se borra al cerrarlo.
     */
    public final class CompiledProgram implements AutoCloseable {

        private final Path workDir;
        private final Path classesDir;
        private final String mainClass;
        private final List<CompilerDiagnostic> diagnostics;
        private final long compileMs;

        private CompiledProgram(Path workDir, Path classesDir, String mainClass,
                List<CompilerDiagnostic> diagnostics, long compileMs) {
            this.workDir = workDir;
            this.classesDir = classesDir;
            this.mainClass = mainClass;
            this.diagnostics = diagnostics;
            this.compileMs = compileMs;
        }

        public boolean success() {
            return mainClass != null && diagnostics.stream().noneMatch(d -> "ERROR".equals(d.severity()));
        }

        public List<CompilerDiagnostic> diagnostics() {
            return diagnostics;
        }

        public long compileMs() {
            return compileMs;
        }

        public ExecutionResult run(String stdin) {
            return run(stdin, Map.of());
        }

        /**
         * Ejecuta el programa en una carpeta de trabajo nueva que contiene los ficheros
         * de datos indicados (nombre → contenido), accesibles con rutas relativas.
         */
        public ExecutionResult run(String stdin, Map<String, String> files) {
            if (!success()) {
                return ExecutionResult.compileError(diagnostics, compileMs);
            }
            return execute(this, stdin == null ? "" : stdin, files == null ? Map.of() : files);
        }

        /**
         * Ejecuta el programa paso a paso bajo el depurador y devuelve, para cada línea
         * ejecutada, las variables y la salida mostrada hasta ese momento.
         */
        public TraceResult trace(String stdin, Map<String, String> files) {
            if (!success()) {
                return TraceResult.compileError(diagnostics);
            }
            String input = stdin == null ? "" : stdin;
            Map<String, String> data = files == null ? Map.of() : files;
            return withSlot(() -> {
                Path runDir = prepareRunDir(this, data);
                return new ProgramTracer(props, diagnostics, mainClass,
                        extra -> buildCommand(this, runDir, extra)).trace(input);
            });
        }

        @Override
        public void close() {
            deleteRecursively(workDir);
        }
    }

    /** Compila y ejecuta paso a paso. */
    public TraceResult compileAndTrace(String source, String stdin, Map<String, String> files) {
        try (CompiledProgram program = compile(source)) {
            return program.trace(stdin, files);
        }
    }

    /**
     * Atajo: compila, ejecuta con la entrada dada y limpia.
     */
    public ExecutionResult compileAndRun(String source, String stdin) {
        return compileAndRun(source, stdin, Map.of());
    }

    public ExecutionResult compileAndRun(String source, String stdin, Map<String, String> files) {
        try (CompiledProgram program = compile(source)) {
            return program.run(stdin, files);
        }
    }

    public CompiledProgram compile(String source) {
        long start = System.nanoTime();
        Path workDir;
        try {
            workDir = Files.createTempDirectory("aap-run-");
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
        Path srcDir = workDir.resolve("src");
        Path classesDir = workDir.resolve("classes");
        try {
            SourceAnalyzer.SourceInfo info = SourceAnalyzer.analyze(source);
            Path sourceFile = srcDir.resolve(info.relativePath());
            Files.createDirectories(Objects.requireNonNull(sourceFile.getParent()));
            Files.createDirectories(classesDir);
            Files.writeString(sourceFile, source, StandardCharsets.UTF_8);

            List<Path> sources = new ArrayList<>(List.of(sourceFile));
            String code = SourceAnalyzer.stripCommentsAndLiterals(source);
            if (USES_LECTURAS.matcher(code).find() && !DECLARES_LECTURAS.matcher(code).find()) {
                // misma carpeta y paquete que el programa, para que sea accesible sin import
                Path lecturasFile = sourceFile.resolveSibling("Lecturas.java");
                String header = info.packageName() == null ? "" : "package " + info.packageName() + ";\n";
                Files.writeString(lecturasFile, header + lecturasSource, StandardCharsets.UTF_8);
                sources.add(lecturasFile);
            }

            DiagnosticCollector<JavaFileObject> collector = new DiagnosticCollector<>();
            boolean ok;
            try (StandardJavaFileManager fm = compiler.getStandardFileManager(collector, Locale.ROOT, StandardCharsets.UTF_8)) {
                List<String> options = List.of("-d", classesDir.toString(), "-encoding", "UTF-8",
                        "-proc:none", "-g", "-Xmaxerrs", "30");
                Iterable<? extends JavaFileObject> units = fm.getJavaFileObjectsFromPaths(sources);
                ok = compiler.getTask(null, fm, collector, options, null, units).call();
            }
            List<CompilerDiagnostic> diagnostics = new ArrayList<>();
            for (Diagnostic<? extends JavaFileObject> d : collector.getDiagnostics()) {
                if (d.getKind() == Diagnostic.Kind.NOTE) {
                    continue;
                }
                if (d.getSource() != null && !Path.of(d.getSource().toUri()).toAbsolutePath().normalize()
                        .equals(sourceFile.toAbsolutePath().normalize())) {
                    continue; // solo interesan los mensajes del código del alumno
                }
                String severity = d.getKind() == Diagnostic.Kind.ERROR ? "ERROR" : "WARNING";
                long col = Math.max(1, d.getColumnNumber());
                long endCol = col;
                if (d.getStartPosition() >= 0 && d.getEndPosition() > d.getStartPosition()) {
                    endCol = col + Math.min(80, d.getEndPosition() - d.getStartPosition());
                }
                diagnostics.add(new CompilerDiagnostic(severity, Math.max(1, d.getLineNumber()), col, endCol,
                        d.getCode(), d.getMessage(Locale.ROOT), ErrorHints.forCompilerCode(d.getCode())));
            }
            String mainClass = null;
            if (ok) {
                mainClass = findMainClass(classesDir, info);
                if (mainClass == null) {
                    diagnostics.add(new CompilerDiagnostic("ERROR", 1, 1, 1, "aap.no.main",
                            "No se ha encontrado el método main.",
                            "Todo programa necesita: public static void main(String[] args) dentro de una clase."));
                }
            }
            long ms = (System.nanoTime() - start) / 1_000_000;
            return new CompiledProgram(workDir, classesDir, mainClass, List.copyOf(diagnostics), ms);
        } catch (IOException e) {
            deleteRecursively(workDir);
            throw new UncheckedIOException(e);
        } catch (RuntimeException e) {
            deleteRecursively(workDir);
            throw e;
        }
    }

    /**
     * Localiza la clase con main. Se cargan las clases sin inicializarlas, así que
     * no se ejecuta código del alumno dentro del servidor.
     */
    private String findMainClass(Path classesDir, SourceAnalyzer.SourceInfo info) throws IOException {
        List<String> candidates;
        try (Stream<Path> files = Files.walk(classesDir)) {
            candidates = files
                    .filter(p -> p.toString().endsWith(".class"))
                    .map(p -> classesDir.relativize(p).toString())
                    .map(p -> p.substring(0, p.length() - ".class".length()).replace('/', '.').replace('\\', '.'))
                    .sorted(Comparator.comparing((String c) -> c.contains("$")).thenComparing(c -> c))
                    .toList();
        }
        String preferred = (info.packageName() == null ? "" : info.packageName() + ".")
                + info.fileName().replace(".java", "");
        try (URLClassLoader loader = new URLClassLoader(new URL[] {classesDir.toUri().toURL()},
                ClassLoader.getPlatformClassLoader())) {
            List<String> ordered = new ArrayList<>();
            if (candidates.contains(preferred)) {
                ordered.add(preferred);
            }
            candidates.stream().filter(c -> !c.equals(preferred)).forEach(ordered::add);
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

    private ExecutionResult execute(CompiledProgram program, String stdin, Map<String, String> files) {
        return withSlot(() -> doExecute(program, stdin, prepareRunDir(program, files)));
    }

    /** Ejecuta la tarea cuando hay un hueco libre (se limitan las JVM simultáneas). */
    private <T> T withSlot(java.util.function.Supplier<T> task) {
        boolean acquired;
        try {
            acquired = slots.tryAcquire(props.queueTimeout().toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ExecutionBusyException();
        }
        if (!acquired) {
            throw new ExecutionBusyException();
        }
        try {
            return task.get();
        } finally {
            slots.release();
        }
    }

    /** Carpeta de trabajo limpia para una ejecución, con los ficheros de datos. */
    private static Path prepareRunDir(CompiledProgram program, Map<String, String> files) {
        try {
            Path runDir = Files.createTempDirectory(program.workDir, "run-");
            for (Map.Entry<String, String> f : files.entrySet()) {
                String name = f.getKey();
                if (name == null || !SAFE_FILE_NAME.matcher(name).matches() || name.contains("..")) {
                    throw new IllegalArgumentException("Nombre de fichero de datos no válido: " + name);
                }
                Files.writeString(runDir.resolve(name), f.getValue() == null ? "" : f.getValue(),
                        StandardCharsets.UTF_8);
            }
            return runDir;
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    /**
     * Gestor de seguridad del programa del alumno: solo puede leer sus clases y leer y
     * escribir en su carpeta de trabajo; nada de red, procesos ni otros ficheros. Java 24
     * eliminó el SecurityManager, así que en esas versiones se avisa y se ejecuta sin él
     * (el aislamiento queda a cargo del contenedor).
     */
    private static final boolean SANDBOX = Runtime.version().feature() < 24
            && !"false".equalsIgnoreCase(System.getProperty("aap.sandbox", System.getenv("APP_EXEC_SANDBOX")));

    private static final List<String> SANDBOX_WARNINGS = List.of(
            "WARNING: A command line option has enabled the Security Manager",
            "WARNING: The Security Manager is deprecated");

    private Path writePolicy(CompiledProgram program, Path runDir) throws IOException {
        String launcher = launcherDir.toUri().toString();
        String policy = """
                grant codeBase "%s-" {
                    permission java.security.AllPermission;
                };
                grant {
                    permission java.io.FilePermission "%s", "read";
                    permission java.io.FilePermission "%s", "read";
                    permission java.io.FilePermission "%s", "read,write,delete";
                    permission java.util.PropertyPermission "*", "read";
                    permission java.lang.RuntimePermission "exitVM.*";
                };
                """.formatted(launcher,
                policyPath(program.classesDir.resolve("-")),
                policyPath(runDir),
                policyPath(runDir.resolve("-")));
        Path file = program.workDir.resolve(runDir.getFileName() + ".policy");
        Files.writeString(file, policy, StandardCharsets.UTF_8);
        return file;
    }

    private static String policyPath(Path p) {
        return p.toAbsolutePath().toString().replace("\\", "\\\\").replace("\"", "\\\"");
    }

    private static String cleanStderr(String stderr) {
        if (!SANDBOX || stderr.isEmpty()) {
            return stderr;
        }
        return java.util.Arrays.stream(stderr.split("\n", -1))
                .filter(line -> SANDBOX_WARNINGS.stream().noneMatch(line::startsWith))
                .collect(java.util.stream.Collectors.joining("\n"));
    }

    /** Orden para arrancar la JVM del alumno; {@code extraJvmArgs} va antes del classpath. */
    private ProcessBuilder buildCommand(CompiledProgram program, Path runDir, List<String> extraJvmArgs) {
        List<String> cmd = new ArrayList<>(List.of(
                javaBinary.toString(),
                "-Xmx" + props.maxMemoryMb() + "m",
                "-Xss4m",
                "-XX:+UseSerialGC",
                "-XX:TieredStopAtLevel=1",
                "-XX:-UsePerfData",
                "-XX:+DisableAttachMechanism",
                "-Xshare:auto",
                "-Dfile.encoding=UTF-8",
                "-Dstdout.encoding=UTF-8",
                "-Dstderr.encoding=UTF-8",
                "-Duser.language=es",
                "-Duser.country=ES",
                "-cp", program.classesDir + java.io.File.pathSeparator + launcherDir,
                LAUNCHER,
                program.mainClass));
        cmd.addAll(cmd.indexOf("-cp"), extraJvmArgs);
        if (SANDBOX) {
            try {
                Path policy = writePolicy(program, runDir);
                int at = cmd.indexOf("-cp");
                cmd.addAll(at, List.of("-Djava.security.manager", "-Djava.security.policy==" + policy));
            } catch (IOException e) {
                throw new UncheckedIOException(e);
            }
        }
        ProcessBuilder pb = new ProcessBuilder(cmd).directory(runDir.toFile());
        pb.environment().clear();
        pb.environment().put("LANG", "C.UTF-8");
        pb.environment().put("PATH", "/usr/bin:/bin");
        return pb;
    }

    static String cleanErr(String stderr) {
        return cleanStderr(stderr);
    }

    private ExecutionResult doExecute(CompiledProgram program, String stdin, Path runDir) {
        ProcessBuilder pb = buildCommand(program, runDir, List.of());

        long start = System.nanoTime();
        Process process;
        try {
            process = pb.start();
        } catch (IOException e) {
            throw new UncheckedIOException("No se ha podido arrancar la JVM", e);
        }
        LimitedCapture out = new LimitedCapture(props.maxOutputBytes());
        LimitedCapture err = new LimitedCapture(props.maxOutputBytes());
        CompletableFuture<Void> outTask = CompletableFuture.runAsync(() -> out.drain(process.getInputStream()),
                Thread::startVirtualThread);
        CompletableFuture<Void> errTask = CompletableFuture.runAsync(() -> err.drain(process.getErrorStream()),
                Thread::startVirtualThread);
        Thread.startVirtualThread(() -> {
            try (OutputStream in = process.getOutputStream()) {
                in.write(stdin.getBytes(StandardCharsets.UTF_8));
            } catch (IOException ignored) {
                // el programa terminó sin leer toda la entrada
            }
        });

        boolean finished;
        try {
            finished = process.waitFor(props.timeout().toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            finished = false;
        }
        if (!finished) {
            process.descendants().forEach(ProcessHandle::destroyForcibly);
            process.destroyForcibly();
            try {
                process.waitFor(2, TimeUnit.SECONDS);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        }
        try {
            CompletableFuture.allOf(outTask, errTask).get(2, TimeUnit.SECONDS);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        } catch (ExecutionException | TimeoutException e) {
            log.debug("Lectura de salida incompleta", e);
        }
        long ms = (System.nanoTime() - start) / 1_000_000;

        String stdout = out.text();
        String stderr = cleanStderr(err.text());
        boolean truncated = out.truncated() || err.truncated();
        if (!finished) {
            return new ExecutionResult(ExecutionStatus.TIMEOUT, program.diagnostics(), stdout, stderr, null, ms,
                    truncated, ErrorHints.forTimeout(props.timeout().toSeconds()));
        }
        int exit = process.exitValue();
        ExecutionStatus status = exit == 0 ? ExecutionStatus.OK : ExecutionStatus.RUNTIME_ERROR;
        String hint = exit == 0 ? null : ErrorHints.forRuntime(stderr);
        if (exit != 0 && hint == null && stderr.contains("OutOfMemoryError")) {
            hint = ErrorHints.forRuntime("java.lang.OutOfMemoryError");
        }
        return new ExecutionResult(status, program.diagnostics(), stdout, stderr, exit, ms, truncated, hint);
    }

    static final class LimitedCapture {

        private final int limit;
        private final ByteArrayOutputStream buffer = new ByteArrayOutputStream();
        private volatile boolean truncated;

        LimitedCapture(int limit) {
            this.limit = limit;
        }

        void drain(InputStream in) {
            byte[] chunk = new byte[8192];
            try (in) {
                int read;
                while ((read = in.read(chunk)) != -1) {
                    synchronized (buffer) {
                        int room = limit - buffer.size();
                        if (room > 0) {
                            buffer.write(chunk, 0, Math.min(room, read));
                        }
                        if (read > room) {
                            truncated = true;
                        }
                    }
                }
            } catch (IOException ignored) {
                // proceso destruido
            }
        }

        /** Salida como texto, con saltos de línea "\n" en cualquier sistema operativo. */
        String text() {
            synchronized (buffer) {
                return buffer.toString(StandardCharsets.UTF_8).replace("\r\n", "\n");
            }
        }

        /** Los primeros {@code n} bytes como texto: la salida mostrada hasta un paso. */
        String prefix(long n) {
            synchronized (buffer) {
                byte[] all = buffer.toByteArray();
                int len = (int) Math.max(0, Math.min(all.length, n));
                return new String(all, 0, len, StandardCharsets.UTF_8).replace("\r\n", "\n");
            }
        }

        boolean truncated() {
            return truncated;
        }
    }

    private static void deleteRecursively(Path dir) {
        if (dir == null || !Files.exists(dir)) {
            return;
        }
        try (Stream<Path> walk = Files.walk(dir)) {
            walk.sorted(Comparator.reverseOrder()).forEach(p -> {
                try {
                    Files.deleteIfExists(p);
                } catch (IOException ignored) {
                    // se intentará en la próxima limpieza del SO
                }
            });
        } catch (IOException e) {
            log.warn("No se pudo borrar {}", dir, e);
        }
    }
}
