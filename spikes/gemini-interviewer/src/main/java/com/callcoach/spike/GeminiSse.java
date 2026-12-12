package com.callcoach.spike;

import java.util.regex.Pattern;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/** Parsing helpers for Gemini's streamGenerateContent?alt=sse response lines. */
final class GeminiSse {

    private static final ObjectMapper JSON = new ObjectMapper();
    /** Sentence end: . ! or ? followed by whitespace or the end of the text (not "2.5"). */
    private static final Pattern SENTENCE_END = Pattern.compile("[.!?](\\s|$)");

    private GeminiSse() {
    }

    /** Text of one "data: {...}" line; empty for other lines. Thought parts are skipped. */
    static String textOf(String line) {
        if (!line.startsWith("data:")) {
            return "";
        }
        try {
            JsonNode root = JSON.readTree(line.substring(5).trim());
            StringBuilder text = new StringBuilder();
            for (JsonNode part : root.path("candidates").path(0).path("content").path("parts")) {
                if (!part.path("thought").asBoolean(false)) {
                    text.append(part.path("text").asText(""));
                }
            }
            return text.toString();
        } catch (Exception e) {
            return "";
        }
    }

    /** The browser speaks sentence by sentence, so the first complete sentence is when speech can start. */
    static boolean hasCompleteSentence(String text) {
        return SENTENCE_END.matcher(text).find();
    }
}
