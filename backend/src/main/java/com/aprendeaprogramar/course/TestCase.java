package com.aprendeaprogramar.course;

public record TestCase(String name, String input, String expected, MatchMode match, boolean hidden) {

    public TestCase {
        input = input == null ? "" : input;
        expected = expected == null ? "" : expected;
        match = match == null ? MatchMode.CONTAINS : match;
    }
}
