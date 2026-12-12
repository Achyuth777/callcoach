package com.callcoach.realtime.ws;

import java.util.Set;

import com.callcoach.realtime.session.SessionEvent;
import com.callcoach.realtime.session.SpeechTiming;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns a client frame into a session event (contracts/realtime-protocol.md §2). Anything unexpected is
 * {@link ClientMessage.Invalid}; the state machine checks whether a valid message is allowed right now.
 */
final class ClientMessageParser {

    private static final Set<String> VOICE_MODES = Set.of("speech", "typed");

    private static final int MAX_TIMING_MS = 3_600_000;
    private static final int MAX_PAUSES = 1_000;

    private final JsonMapper json;

    ClientMessageParser(JsonMapper json) {
        this.json = json;
    }

    ClientMessage parse(String frame) {
        JsonNode root;
        try {
            root = json.readTree(frame);
        } catch (JacksonException e) {
            return new ClientMessage.Invalid("Messages must be JSON objects.");
        }
        if (root == null || !root.isObject() || !root.path("type").isString()) {
            return new ClientMessage.Invalid("Messages must be JSON objects with a type.");
        }
        String type = root.path("type").asString();
        return switch (type) {
            case "session.start" -> {
                String mode = root.path("voiceMode").asString("");
                yield VOICE_MODES.contains(mode) ? event(new SessionEvent.StartRequested())
                        : new ClientMessage.Invalid("voiceMode must be speech or typed.");
            }
            case "turn.final" -> answer(type, root, timing(root.path("timing")));
            case "answer.text" -> answer(type, root, null);
            case "playback.finished" -> turnId(root.path("turnId"));
            case "question.repeat" -> event(new SessionEvent.RepeatRequested());
            case "reply.retry" -> event(new SessionEvent.ReplyRetryRequested());
            case "session.pause" -> event(new SessionEvent.PauseRequested());
            case "session.resume" -> event(new SessionEvent.ResumeRequested());
            case "session.end" -> event(new SessionEvent.EndRequested());
            case "ping" -> new ClientMessage.Ping();
            default -> new ClientMessage.Invalid("Unknown message type.");
        };
    }

    private static ClientMessage answer(String type, JsonNode root, SpeechTiming timing) {
        return root.path("text").isString()
                ? event(new SessionEvent.CandidateAnswered(printable(root.path("text").asString()), timing))
                : new ClientMessage.Invalid(type + " needs a text field.");
    }

    /** Drops control characters except tabs and line breaks: PostgreSQL cannot store NUL. */
    private static String printable(String text) {
        return text.replaceAll("[\\p{Cntrl}&&[^\\t\\r\\n]]", "");
    }

    /** Timing is optional extra information: if it is missing or makes no sense, the answer still counts. */
    private static SpeechTiming timing(JsonNode node) {
        JsonNode pauses = node.path("longPauses");
        boolean pausesMeasured = !pauses.isNull() && !pauses.isMissingNode();
        if (!inRange(node.path("startDelayMs"), MAX_TIMING_MS) || !inRange(node.path("speechMs"), MAX_TIMING_MS)
                || pausesMeasured && !inRange(pauses, MAX_PAUSES)) {
            return null;
        }
        return new SpeechTiming(node.path("startDelayMs").asInt(), node.path("speechMs").asInt(),
                pausesMeasured ? pauses.asInt() : null);
    }

    private static boolean inRange(JsonNode node, int max) {
        return node.isIntegralNumber() && node.canConvertToInt() && node.asInt() >= 0 && node.asInt() <= max;
    }

    private static ClientMessage turnId(JsonNode node) {
        try {
            int id = node.isNumber() ? node.intValue() : Integer.parseInt(node.asString(""));
            return id >= 0 ? event(new SessionEvent.PlaybackFinished(id))
                    : new ClientMessage.Invalid("turnId must be a turn number.");
        } catch (NumberFormatException e) {
            return new ClientMessage.Invalid("turnId must be a turn number.");
        }
    }

    private static ClientMessage event(SessionEvent.ClientEvent event) {
        return new ClientMessage.Event(event);
    }
}
