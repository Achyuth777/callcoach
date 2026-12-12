package com.callcoach.evaluation.delivery;

/** A spoken answer with its browser-measured timing (see {@code interview_turns}, V6). */
public record SpokenAnswer(String text, int startDelayMs, int speechMs, Integer longPauses) {

    int words() {
        String stripped = text.strip();
        return stripped.isEmpty() ? 0 : stripped.split("\\s+").length;
    }
}
