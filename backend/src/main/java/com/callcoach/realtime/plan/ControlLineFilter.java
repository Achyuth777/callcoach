package com.callcoach.realtime.plan;

import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Splits one streamed interviewer reply into speech and its trailing control line
 * ({@code <<follow_up|next_question|wrap_up|end>>}), so the control line never reaches the browser.
 * Text is released as soon as it cannot be the start of a control line, so {@code 1 << 3} in a question is speech.
 * Not thread-safe: one instance per reply, used from the session's actor.
 */
public final class ControlLineFilter {

    private static final Pattern CONTROL = Pattern.compile("<<\\s*([a-z_]+)\\s*>>\\s*$");
    /** Any {@code <<words>>}, known or not: never speech. */
    private static final Pattern MARKER = Pattern.compile("<<[\\sA-Za-z_-]{0,40}>>");
    /** Text that more characters could still turn into a marker. */
    private static final Pattern UNDECIDED = Pattern.compile("<<[\\sA-Za-z_-]{0,40}>?");

    private final StringBuilder all = new StringBuilder();
    private int released;
    private int controlStart = -1;

    /** Adds a streamed delta; returns the text that is now safe to show and speak. */
    public String accept(String delta) {
        all.append(delta);
        if (controlStart >= 0) {
            return "";
        }
        return releaseTo(safeEnd());
    }

    /** Up to where the text is certainly speech. Finds the control line on the way. */
    private int safeEnd() {
        for (int idx = all.indexOf("<<", released); idx >= 0; idx = all.indexOf("<<", idx + 1)) {
            String rest = all.substring(idx);
            if (MARKER.matcher(rest).lookingAt()) {
                controlStart = idx;
                return idx;
            }
            if (UNDECIDED.matcher(rest).matches()) {
                return idx;
            }
        }
        return !all.isEmpty() && all.charAt(all.length() - 1) == '<' ? all.length() - 1 : all.length();
    }

    private String releaseTo(int end) {
        String out = all.substring(released, end);
        released = end;
        return out;
    }

    /** Ends the stream; returns any remaining speech. */
    public String finish() {
        if (controlStart >= 0) {
            return "";
        }
        return cutOffControlLine(all.substring(released)) ? "" : releaseTo(all.length());
    }

    /** Whether a reply stopped in the middle of its control line, for example at the token limit. */
    private static boolean cutOffControlLine(String held) {
        if (!held.startsWith("<<")) {
            return false;
        }
        String word = held.substring(2).replace(">", "").strip();
        for (InterviewControl control : InterviewControl.values()) {
            if (control.wireValue().startsWith(word)) {
                return true;
            }
        }
        return false;
    }

    /** The speech released so far exactly as it was sent, for a client that reconnects in the middle of a reply. */
    public String releasedText() {
        return all.substring(0, released);
    }

    /** All speech released so far (what gets saved as the interviewer turn). */
    public String spokenText() {
        return releasedText().strip();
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
