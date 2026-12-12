package com.callcoach.realtime.plan;

import java.util.Locale;
import java.util.Optional;

/**
 * The control line that ends every interviewer reply (ARCHITECTURE §3.2), e.g. {@code <<next_question>>}.
 * It tells the server how the interview moves on; it is never shown or spoken.
 */
public enum InterviewControl {
    FOLLOW_UP,
    NEXT_QUESTION,
    WRAP_UP,
    END;

    /** The wire value, as written by the LLM and sent in {@code interviewer.text_end}. */
    public String wireValue() {
        return name().toLowerCase(Locale.ROOT);
    }

    static Optional<InterviewControl> fromWire(String value) {
        for (InterviewControl control : values()) {
            if (control.wireValue().equals(value)) {
                return Optional.of(control);
            }
        }
        return Optional.empty();
    }
}
