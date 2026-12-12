package com.callcoach.interview.domain;

/** FR-10. Stored as its name in {@code interviews.type}. */
public enum InterviewType {
    TECHNICAL("Technical"),
    HR("HR"),
    BEHAVIOURAL("Behavioural"),
    SYSTEM_DESIGN("System design");

    private final String label;

    InterviewType(String label) {
        this.label = label;
    }

    public String label() {
        return label;
    }
}
