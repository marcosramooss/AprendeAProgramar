package com.aprendeaprogramar.web;

public class RateLimitExceededException extends RuntimeException {

    public RateLimitExceededException() {
        super("Has enviado muchas ejecuciones seguidas. Espera unos segundos y vuelve a intentarlo.");
    }
}
