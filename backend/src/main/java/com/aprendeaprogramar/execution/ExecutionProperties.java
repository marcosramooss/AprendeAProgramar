package com.aprendeaprogramar.execution;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Límites aplicados a cada programa del alumno.
 */
@ConfigurationProperties(prefix = "app.execution")
public record ExecutionProperties(
        Duration timeout,
        int maxMemoryMb,
        int maxOutputBytes,
        int maxConcurrent,
        Duration queueTimeout) {

    public ExecutionProperties {
        if (timeout == null) {
            timeout = Duration.ofSeconds(5);
        }
        if (maxMemoryMb <= 0) {
            maxMemoryMb = 128;
        }
        if (maxOutputBytes <= 0) {
            maxOutputBytes = 64 * 1024;
        }
        if (maxConcurrent <= 0) {
            maxConcurrent = 4;
        }
        if (queueTimeout == null) {
            queueTimeout = Duration.ofSeconds(15);
        }
    }

    public static ExecutionProperties defaults() {
        return new ExecutionProperties(null, 0, 0, 0, null);
    }
}
