package com.callcoach.realtime.protocol;

import java.util.List;

import com.fasterxml.jackson.annotation.JsonInclude;
import com.fasterxml.jackson.annotation.JsonProperty;

/**
 * Server → client messages (contracts/realtime-protocol.md §2). Each serialises as one JSON object whose
 * {@code type} field names the message. {@code turnId} is the turn's {@code seq} as a string.
 */
public sealed interface ServerMessage {

    @JsonProperty("type")
    String type();

    record State(String value) implements ServerMessage {
        public String type() { return "state"; }
    }

    record TranscriptFinal(String turnId, String text) implements ServerMessage {
        public String type() { return "transcript.final"; }
    }

    record InterviewerText(String turnId, String delta) implements ServerMessage {
        public String type() { return "interviewer.text"; }
    }

    record InterviewerTextEnd(String turnId, String control) implements ServerMessage {
        public String type() { return "interviewer.text_end"; }
    }

    record Snapshot(String state, List<SnapshotTurn> turns, long elapsedSeconds, long remainingSeconds)
            implements ServerMessage {
        public Snapshot {
            turns = List.copyOf(turns);
        }

        public String type() { return "session.snapshot"; }
    }

    /** {@code streaming}: the reply is still being written; its next deltas continue this text. Sent only when true. */
    record SnapshotTurn(String turnId, String speaker, String text,
            @JsonInclude(JsonInclude.Include.NON_DEFAULT) boolean streaming) {
        public SnapshotTurn(String turnId, String speaker, String text) {
            this(turnId, speaker, text, false);
        }
    }

    record Timer(long elapsedSeconds, long remainingSeconds) implements ServerMessage {
        public String type() { return "timer"; }
    }

    @JsonInclude(JsonInclude.Include.NON_NULL)
    record Error(String code, boolean retryable, String message) implements ServerMessage {
        public String type() { return "error"; }
    }

    record SessionEnded(String reason) implements ServerMessage {
        public String type() { return "session.ended"; }
    }

    record Pong() implements ServerMessage {
        public String type() { return "pong"; }
    }
}
