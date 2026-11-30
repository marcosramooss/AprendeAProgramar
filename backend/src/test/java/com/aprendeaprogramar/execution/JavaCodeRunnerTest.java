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
