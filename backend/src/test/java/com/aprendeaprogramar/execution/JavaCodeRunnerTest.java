package com.aprendeaprogramar.execution;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;

import org.junit.jupiter.api.Test;

class JavaCodeRunnerTest {

    private final JavaCodeRunner runner = new JavaCodeRunner(
            new ExecutionProperties(Duration.ofSeconds(3), 128, 4096, 2, Duration.ofSeconds(10)));

    @Test
    void ejecutaHolaMundoConPaquete() {
        ExecutionResult r = runner.compileAndRun("""
                package PrimerosPasos;
                public class Hola {
                    public static void main(String[] args) {
                        System.out.println("Hola, ñandú");
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).isEqualTo("Hola, ñandú\n");
        assertThat(r.stderr()).isEmpty();
    }

    @Test
    void leeEntradaConBufferedReader() {
        ExecutionResult r = runner.compileAndRun("""
                import java.io.*;
                public class Doble {
                    public static void main(String[] args) throws IOException {
                        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));
                        int n = Integer.parseInt(leer.readLine());
                        System.out.println(n * 2);
                    }
                }
                """, "21\n");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout().trim()).isEqualTo("42");
    }

    @Test
    void devuelveErroresDeCompilacionConPista() {
        ExecutionResult r = runner.compileAndRun("""
                public class Roto {
                    public static void main(String[] args) {
                        System.out.println("falta punto y coma")
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.COMPILE_ERROR);
        assertThat(r.diagnostics()).isNotEmpty();
        CompilerDiagnostic d = r.diagnostics().get(0);
        assertThat(d.line()).isEqualTo(3);
        assertThat(d.hint()).contains("punto y coma");
    }

    @Test
    void cortaBuclesInfinitos() {
        ExecutionResult r = runner.compileAndRun("""
                public class Bucle {
                    public static void main(String[] args) {
                        while (true) { }
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.TIMEOUT);
        assertThat(r.hint()).contains("bucle infinito");
    }

    @Test
    void explicaExcepcionesEnTiempoDeEjecucion() {
        ExecutionResult r = runner.compileAndRun("""
                public class Div {
                    public static void main(String[] args) {
                        int cero = 0;
                        System.out.println(10 / cero);
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
        assertThat(r.hint()).startsWith("ArithmeticException");
    }

    @Test
    void limitaLaSalida() {
        ExecutionResult r = runner.compileAndRun("""
                public class Mucho {
                    public static void main(String[] args) {
                        for (int i = 0; i < 100000; i++) System.out.println("linea " + i);
                    }
                }
                """, "");
        assertThat(r.truncated()).isTrue();
        assertThat(r.stdout().length()).isLessThanOrEqualTo(4096);
    }

    @Test
    void encuentraMainEnClaseNoPublica() {
        ExecutionResult r = runner.compileAndRun("""
                class Punto { int x = 3; }
                class App {
                    public static void main(String[] args) {
                        System.out.println(new Punto().x);
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout().trim()).isEqualTo("3");
    }

    @Test
    void avisaSiNoHayMain() {
        ExecutionResult r = runner.compileAndRun("public class SinMain { }", "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.COMPILE_ERROR);
        assertThat(r.diagnostics().get(0).code()).isEqualTo("aap.no.main");
    }

    @Test
    void usaLecturasSinTenerQueCopiarla() {
        ExecutionResult r = runner.compileAndRun("""
                public class Edad {
                    public static void main(String[] args) {
                        String nombre = Lecturas.leerString("Nombre: ");
                        int edad = Lecturas.leerEnteroEnRango("Edad: ", 0, 120);
                        System.out.println(nombre + " tiene " + edad + " años");
                    }
                }
                """, "Ana\nabc\n200\n30\n");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).contains("ERROR: Introduce un número entero válido.")
                .contains("ERROR: El valor debe estar entre 0 y 120.")
                .contains("Ana tiene 30 años");
    }

    @Test
    void usaLecturasDentroDeUnPaquete() {
        ExecutionResult r = runner.compileAndRun("""
                package PrimerosPasos;
                public class Ejercicio1 {
                    public static void main(String[] args) {
                        boolean si = Lecturas.leerSiNo("¿Seguir?");
                        System.out.println("Respuesta: " + si);
                    }
                }
                """, "s\n");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).contains("Respuesta: true");
    }

    @Test
    void losErroresSoloSeÑalanElCodigoDelAlumno() {
        ExecutionResult r = runner.compileAndRun("""
                public class Roto {
                    public static void main(String[] args) {
                        int n = Lecturas.leerEntero("N: ")
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.COMPILE_ERROR);
        assertThat(r.diagnostics()).allMatch(d -> d.line() <= 5);
    }

    @Test
    void variosLectoresDeTecladoNoSeRobanLaEntrada() {
        ExecutionResult r = runner.compileAndRun("""
                import java.io.*;
                public class Varios {
                    static String pedir(String msg) throws IOException {
                        BufferedReader otro = new BufferedReader(new InputStreamReader(System.in));
                        System.out.print(msg);
                        return otro.readLine();
                    }
                    public static void main(String[] args) throws IOException {
                        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));
                        String a = leer.readLine();
                        String b = pedir("B: ");
                        int c = Lecturas.leerEntero("C: ");
                        java.util.Scanner sc = new java.util.Scanner(System.in);
                        String d = sc.nextLine();
                        System.out.println(a + "-" + b + "-" + c + "-" + d);
                    }
                }
                """, "uno\ndos\n3\ncuatro\n");
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).contains("uno-dos-3-cuatro");
    }

    @Test
    void elRastroDeLaExcepcionNoMuestraElLanzador() {
        ExecutionResult r = runner.compileAndRun("""
                public class Falla {
                    public static void main(String[] args) {
                        int[] v = new int[2];
                        v[5] = 1;
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
        assertThat(r.stderr()).contains("Exception in thread \"main\" java.lang.ArrayIndexOutOfBoundsException")
                .contains("at Falla.main").doesNotContain("aap.runtime").doesNotContain("reflect");
    }

    @Test
    void noPuedeUsarLaRed() {
        ExecutionResult r = runner.compileAndRun("""
                public class Red {
                    public static void main(String[] args) throws Exception {
                        new java.net.Socket("example.com", 80);
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
        assertThat(r.stderr()).contains("AccessControlException").doesNotContain("Security Manager is deprecated");
        assertThat(r.hint()).contains("Por seguridad");
    }

    @Test
    void noPuedeLeerFicherosFueraDeSuCarpeta() throws Exception {
        java.nio.file.Path secreto = java.nio.file.Files.createTempFile("secreto", ".txt");
        java.nio.file.Files.writeString(secreto, "clave");
        try {
            String ruta = secreto.toAbsolutePath().toString().replace("\\", "\\\\");
            ExecutionResult r = runner.compileAndRun("""
                    import java.nio.file.*;
                    public class Espia {
                        public static void main(String[] args) throws Exception {
                            System.out.println(Files.readString(Path.of("%s")));
                        }
                    }
                    """.formatted(ruta), "");
            assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
            assertThat(r.stdout()).doesNotContain("clave");
        } finally {
            java.nio.file.Files.deleteIfExists(secreto);
        }
    }

    @Test
    void noPuedeLanzarOtrosProgramas() {
        ExecutionResult r = runner.compileAndRun("""
                public class Proceso {
                    public static void main(String[] args) throws Exception {
                        new ProcessBuilder("java", "-version").start();
                    }
                }
                """, "");
        assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
        assertThat(r.stderr()).contains("AccessControlException");
    }

    @Test
    void leeFicherosDeDatosConRutaRelativa() {
        ExecutionResult r = runner.compileAndRun("""
                import java.io.*;
                public class Lector {
                    public static void main(String[] args) throws IOException {
                        try (BufferedReader br = new BufferedReader(new FileReader("alumnos.txt"))) {
                            String linea;
                            while ((linea = br.readLine()) != null) {
                                String[] partes = linea.split(";");
                                System.out.println(partes[0] + " -> " + partes[1]);
                            }
                        }
                    }
                }
                """, "", java.util.Map.of("alumnos.txt", "Ana;8\nLuis;6\n"));
        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).isEqualTo("Ana -> 8\nLuis -> 6\n");
    }

    @Test
    void cadaEjecucionEmpiezaConUnaCarpetaLimpia() {
        String code = """
                import java.io.*;
                public class Escritor {
                    public static void main(String[] args) throws IOException {
                        File f = new File("salida.txt");
                        System.out.println(f.exists() ? "ya existia" : "nuevo");
                        try (PrintWriter pw = new PrintWriter(new FileWriter(f))) {
                            pw.println("hola");
                        }
                    }
                }
                """;
        try (JavaCodeRunner.CompiledProgram p = runner.compile(code)) {
            assertThat(p.run("").stdout().trim()).isEqualTo("nuevo");
            assertThat(p.run("").stdout().trim()).isEqualTo("nuevo");
        }
    }

    @Test
    void usaComaDecimalEspanolaEnPrintf() {
        ExecutionResult r = runner.compileAndRun("""
                public class Fmt {
                    public static void main(String[] args) {
                        System.out.printf("%.2f%n", 3.14159);
                    }
                }
                """, "");
        assertThat(r.stdout().trim()).isEqualTo("3,14");
    }
}
