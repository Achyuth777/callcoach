package com.callcoach.interview.domain;

/** One row of {@code interview_turns} as shown in the transcript view (FR-44). Word timings are not loaded. */
public record TranscriptTurn(int seq, String speaker, String text, Integer startedOffsetMs) {
}
