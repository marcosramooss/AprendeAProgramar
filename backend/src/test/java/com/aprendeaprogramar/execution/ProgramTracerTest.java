package com.aprendeaprogramar.execution;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.List;
import java.util.Map;

import com.aprendeaprogramar.execution.TraceResult.Step;
import com.aprendeaprogramar.execution.TraceResult.Variable;

import org.junit.jupiter.api.Test;

class ProgramTracerTest {

    private final JavaCodeRunner runner = new JavaCodeRunner(
            new ExecutionProperties(Duration.ofSeconds(3), 128, 4096, 2, Duration.ofSeconds(10)));

    private static Variable var(Step step, String name) {
        return step.frames().get(0).variables().stream().filter(v -> v.name().equals(name)).findFirst().orElse(null);
    }

    @Test
    void registraCadaLineaConSusVariablesYLaSalida() {
        TraceResult r = runner.compileAndTrace("""
                package Bucles;
                import java.io.*;
                public class Suma {
                    public static void main(String[] args) throws IOException {
                        BufferedReader leer = new BufferedReader(new InputStreamReader(System.in));
                        int n = Integer.parseInt(leer.readLine());
                        int suma = 0;
                        for (int i = 1; i <= n; i++) {
                            suma += i;
                        }
                        System.out.println("Suma: " + suma);
                    }
                }
                """, "3\n", Map.of());

        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.stdout()).isEqualTo("Suma: 6\n");
        List<Integer> lines = r.steps().stream().map(Step::line).toList();
        assertThat(lines).startsWith(5, 6, 7, 8, 9).contains(11);
        // La línea 9 (suma += i) se ejecuta una vez por vuelta.
        assertThat(lines.stream().filter(l -> l == 9).count()).isEqualTo(3);

        Step antesDeImprimir = r.steps().stream().filter(s -> s.line() == 11).findFirst().orElseThrow();
        assertThat(var(antesDeImprimir, "suma").value()).isEqualTo("6");
        assertThat(var(antesDeImprimir, "n").value()).isEqualTo("3");
        assertThat(antesDeImprimir.stdout()).isEmpty();
        assertThat(antesDeImprimir.frames().get(0).method()).isEqualTo("main");
    }

    @Test
    void muestraArraysMatricesListasYObjetos() {
        TraceResult r = runner.compileAndTrace("""
                import java.util.*;
                public class Datos {
                    static class Punto { int x = 1; String nombre = "A"; }
                    public static void main(String[] args) {
                        int[] v = {4, 5, 6};
                        int[][] m = {{1, 2}, {3, 4}};
                        ArrayList<String> lista = new ArrayList<>(List.of("a", "b"));
                        Map<String, Integer> notas = new LinkedHashMap<>();
                        notas.put("Ana", 7);
                        Punto p = new Punto();
                        System.out.println("fin");
                    }
                }
                """, "", Map.of());

        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        Step last = r.steps().stream().filter(s -> s.line() == 11).findFirst().orElseThrow();
        assertThat(var(last, "v").items()).containsExactly("4", "5", "6");
        assertThat(var(last, "m").rows()).containsExactly(List.of("1", "2"), List.of("3", "4"));
        assertThat(var(last, "lista").items()).containsExactly("\"a\"", "\"b\"");
        assertThat(var(last, "notas").fields()).singleElement()
                .satisfies(e -> {
                    assertThat(e.name()).isEqualTo("\"Ana\"");
                    assertThat(e.value()).isEqualTo("7");
                });
        assertThat(var(last, "p").fields()).extracting(Variable::name).containsExactly("x", "nombre");
    }

    @Test
    void sigueLasLlamadasAMetodosYMarcaLaExcepcion() {
        TraceResult r = runner.compileAndTrace("""
                public class Div {
                    static int dividir(int a, int b) {
                        return a / b;
                    }
                    public static void main(String[] args) {
                        int x = dividir(6, 3);
                        int y = dividir(x, 0);
                    }
                }
                """, "", Map.of());

        assertThat(r.status()).isEqualTo(ExecutionStatus.RUNTIME_ERROR);
        Step dentro = r.steps().stream().filter(s -> s.line() == 3).findFirst().orElseThrow();
        assertThat(dentro.frames()).extracting(TraceResult.Frame::method).containsExactly("dividir", "main");
        assertThat(var(dentro, "a").value()).isEqualTo("6");
        Step ultimo = r.steps().get(r.steps().size() - 1);
        assertThat(ultimo.line()).isEqualTo(3);
        assertThat(ultimo.exception()).contains("ArithmeticException");
    }

    @Test
    void limitaElNumeroDePasos() {
        TraceResult r = runner.compileAndTrace("""
                public class Largo {
                    public static void main(String[] args) {
                        long s = 0;
                        for (int i = 0; i < 100000; i++) {
                            s += i;
                        }
                        System.out.println(s);
                    }
                }
                """, "", Map.of());

        assertThat(r.status()).isEqualTo(ExecutionStatus.OK);
        assertThat(r.truncated()).isTrue();
        assertThat(r.steps()).hasSize(ProgramTracer.MAX_STEPS);
        assertThat(r.stdout()).isEqualTo("4999950000\n");
    }
}
