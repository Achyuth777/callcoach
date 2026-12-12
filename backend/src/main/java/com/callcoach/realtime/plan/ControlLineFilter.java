package com.callcoach.realtime.plan;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Splits one streamed interviewer reply into speech and its trailing control line
 * ({@code <<follow_up|next_question|wrap_up|end>>}), so the control line never reaches the browser.
 * Text is released as soon as it cannot be the start of a control line. Ported from the Phase 0 spike.
 * Not thread-safe: one instance per reply, used from the session's actor.
 */
public final class ControlLineFilter {

    private static final Pattern CONTROL = Pattern.compile("<<\\s*([a-z_]+)\\s*>>\\s*$");

    private final StringBuilder all = new StringBuilder();
    private int released;
    private int controlStart = -1;

    /** Adds a streamed delta; returns the text that is now safe to show and speak. */
    public String accept(String delta) {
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
            safeEnd = !all.isEmpty() && all.charAt(all.length() - 1) == '<' ? all.length() - 1 : all.length();
        }
        String out = all.substring(released, Math.max(released, safeEnd));
        released = Math.max(released, safeEnd);
        return out;
    }

    /** Ends the stream; returns any remaining speech. */
    public String finish() {
        if (controlStart >= 0) {
            return "";
        }
        String out = all.substring(released);
        released = all.length();
        return out;
    }

    /** All speech released so far (what gets saved as the interviewer turn). */
    public String spokenText() {
        return all.substring(0, controlStart >= 0 ? controlStart : released).strip();
    }

    /**
     * The control value. A missing, unknown or malformed control line counts as {@code FOLLOW_UP}: the spike saw
     * Flash-Lite drop it in about one reply in three, and following up is the safe default.
     */
    public InterviewControl control() {
        return parsedControl().orElse(InterviewControl.FOLLOW_UP);
    }

    /** Whether a well-formed control line ended the reply (logged, to watch prompt quality). */
    public boolean controlPresent() {
        return parsedControl().isPresent();
    }

    private Optional<InterviewControl> parsedControl() {
        if (controlStart < 0) {
            return Optional.empty();
        }
        Matcher m = CONTROL.matcher(all.substring(controlStart));
        return m.matches() ? InterviewControl.fromWire(m.group(1)) : Optional.empty();
    }
}
