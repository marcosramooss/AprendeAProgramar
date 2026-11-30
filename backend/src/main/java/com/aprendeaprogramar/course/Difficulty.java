package com.aprendeaprogramar.course;

import com.fasterxml.jackson.annotation.JsonCreator;

public enum Difficulty {
    FACIL(20),
    MEDIA(35),
    DIFICIL(50);

    private final int xp;

    Difficulty(int xp) {
        this.xp = xp;
    }

    public int xp() {
        return xp;
    }

    @JsonCreator
    public static Difficulty from(String value) {
        String v = value.trim().toUpperCase()
                .replace('Á', 'A').replace('Í', 'I');
        return Difficulty.valueOf(v);
    }
}
