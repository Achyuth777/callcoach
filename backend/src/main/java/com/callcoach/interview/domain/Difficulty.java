package com.callcoach.interview.domain;

/** FR-10. Stored as its name in {@code interviews.difficulty}. */
public enum Difficulty {
    STANDARD("Standard"),
    CHALLENGING("Challenging");

    private final String label;

    Difficulty(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
