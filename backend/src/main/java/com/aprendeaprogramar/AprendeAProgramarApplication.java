package com.aprendeaprogramar;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.context.properties.ConfigurationPropertiesScan;

@SpringBootApplication
@ConfigurationPropertiesScan
public class AprendeAProgramarApplication {

    public static void main(String[] args) {
        SpringApplication.run(AprendeAProgramarApplication.class, args);
    }
}
