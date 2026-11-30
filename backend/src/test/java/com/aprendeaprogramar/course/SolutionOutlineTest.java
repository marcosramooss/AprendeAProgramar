package com.aprendeaprogramar.course;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SolutionOutlineTest {

    private static final String SOLUCION = """
            package Bucles;

            import java.util.Scanner;

            public class Ejercicio3 {
                // Suma los números hasta leer un 0
                public static void main(String[] args) {
                    Scanner sc = new Scanner(System.in);
                    int suma = 0;
                    int n = sc.nextInt();
                    while (n != 0) {
                        if (n > 0) {
                            suma += n;
                        } else {
                            System.out.println("Negativo ignorado");
                        }
                        n = sc.nextInt();
                    }
                    System.out.println("Suma: " + suma);
                }

                static int doble(int x) {
                    return x * 2;
                }
            }
            """;

    @Test
    void conservaLaEstructuraYOcultaLasInstrucciones() {
        String o = SolutionOutline.of(SOLUCION);
        assertThat(o).contains("package Bucles;", "import java.util.Scanner;", "public class Ejercicio3 {",
                "public static void main(String[] args) {", "while (…) {", "if (…) {", "} else {",
                "static int doble(int x) {", "// …");
        assertThat(o).doesNotContain("suma +=", "n != 0", "Suma: ", "x * 2", "Suma los números");
    }

    @Test
    void agrupaInstruccionesSeguidasEnUnSoloComentario() {
        String o = SolutionOutline.of(SOLUCION);
        assertThat(o).doesNotContain("// …\n        // …");
    }

    @Test
    void doWhileYForMantienenSuForma() {
        String o = SolutionOutline.of("""
                class A {
                    void m() {
                        do {
                            x++;
                        } while (x < 10);
                        for (int i = 0; i < 3; i++) System.out.println(i);
                    }
                }
                """);
        assertThat(o).contains("do {", "} while (…);", "for (…) // …");
    }
}
