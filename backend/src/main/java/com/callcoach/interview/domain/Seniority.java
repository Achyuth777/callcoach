package com.callcoach.interview.domain;

/** FR-10. Stored as its name in {@code interviews.seniority}. */
public enum Seniority {
    JUNIOR("Junior"),
    MID("Mid"),
    SENIOR("Senior"),
    STAFF("Staff");

    private final String label;

    Seniority(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
