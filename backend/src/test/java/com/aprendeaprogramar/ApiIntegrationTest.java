package com.aprendeaprogramar;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;

@SpringBootTest
@AutoConfigureMockMvc
class ApiIntegrationTest {

    @Autowired
    MockMvc mvc;

    @Test
    void devuelveElTemario() throws Exception {
        mvc.perform(get("/api/course"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.modules[0].id").value("primeros-pasos"))
                .andExpect(jsonPath("$.totalLessons").isNumber());
    }

    @Test
    void devuelveUnaLeccionSinFiltrarTestsOcultos() throws Exception {
        mvc.perform(get("/api/lessons/hola-mundo"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.title").value("Tu primer programa"))
                .andExpect(jsonPath("$.exercises[0].solution").doesNotExist())
                .andExpect(jsonPath("$.next.id").exists());
    }

    @Test
    void leccionInexistenteDevuelve404() throws Exception {
        mvc.perform(get("/api/lessons/no-existe")).andExpect(status().isNotFound());
    }

    @Test
    void ejecutaCodigo() throws Exception {
        mvc.perform(post("/api/run").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"public class A { public static void main(String[] a) { System.out.println(6*7); } }","stdin":""}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("OK"))
                .andExpect(jsonPath("$.stdout").value("42\n"));
    }

    @Test
    void validaLaPeticion() throws Exception {
        mvc.perform(post("/api/run").contentType(MediaType.APPLICATION_JSON).content("{\"code\":\"\"}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void corrigeUnEjercicio() throws Exception {
        mvc.perform(post("/api/exercises/hola-mundo-1/submit").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"code":"public class E { public static void main(String[] a) { System.out.println(\\"¡Hola, mundo!\\"); } }"}
                                """))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.passed").value(true))
                .andExpect(jsonPath("$.xp").value(20));
    }
}
