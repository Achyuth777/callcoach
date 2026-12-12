package com.callcoach.spike;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Splits the interviewer's streamed reply into speech and the trailing control line
 * ({@code <<follow_up|next_question|wrap_up|end>>}), so the control line is never sent to TTS.
 * Text is released as soon as it cannot be the start of a control line.
 */
final class ControlLineFilter {

    private static final Pattern CONTROL = Pattern.compile("<<\\s*(follow_up|next_question|wrap_up|end)\\s*>>\\s*$");

    private final StringBuilder all = new StringBuilder();
    private int released;
    private int controlStart = -1;

    /** Adds a streamed delta; returns the text that is now safe to speak. */
    String accept(String delta) {
        all.append(delta);
        if (controlStart >= 0) {
            return "";
        }
        int idx = all.indexOf("<<", Math.max(0, released - 1));
        int safeEnd;
        if (idx >= 0) {
            controlStart = idx;
            safeEnd = idx;
        } else {
            safeEnd = all.length() > 0 && all.charAt(all.length() - 1) == '<' ? all.length() - 1 : all.length();
        }
        String out = all.substring(released, Math.max(released, safeEnd));
        released = Math.max(released, safeEnd);
        return out;
    }

    /** Ends the stream; returns any remaining speech. */
    String finish() {
        if (controlStart >= 0) {
            return "";
        }
        String out = all.substring(released);
        released = all.length();
        return out;
    }

    boolean controlSeen() {
        return controlStart >= 0;
    }

    /** The control value, if a well-formed one ended the reply. */
    Optional<String> control() {
        if (controlStart < 0) {
            return Optional.empty();
        }
        Matcher m = CONTROL.matcher(all.substring(controlStart));
        return m.matches() ? Optional.of(m.group(1)) : Optional.empty();
    }
}
