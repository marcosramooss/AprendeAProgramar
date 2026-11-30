package com.aprendeaprogramar.execution;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class SourceAnalyzerTest {

    @Test
    void detectaPaqueteYClasePublica() {
        var info = SourceAnalyzer.analyze("""
                package EstructurasControl;

                import java.io.*;

                public class Ejercicio7 {
                    public static void main(String[] args) {}
                }
                """);
        assertThat(info.packageName()).isEqualTo("EstructurasControl");
        assertThat(info.relativePath()).isEqualTo("EstructurasControl/Ejercicio7.java");
    }

    @Test
    void ignoraComentariosYCadenas() {
        var info = SourceAnalyzer.analyze("""
                // package Falso;
                /* public class Trampa {} */
                class Ayuda {}
                public final class Real {
                    String s = "public class Otra {";
                }
                """);
        assertThat(info.packageName()).isNull();
        assertThat(info.fileName()).isEqualTo("Real.java");
    }

    @Test
    void sinClasePublicaUsaMain() {
        var info = SourceAnalyzer.analyze("class Programa { public static void main(String[] a) {} }");
        assertThat(info.fileName()).isEqualTo("Main.java");
    }

    @Test
    void ignoraClasesPublicasAnidadas() {
        var info = SourceAnalyzer.analyze("""
                class Externa {
                    public static class Interna {}
                }
                public class Principal {}
                """);
        assertThat(info.fileName()).isEqualTo("Principal.java");
    }
}
