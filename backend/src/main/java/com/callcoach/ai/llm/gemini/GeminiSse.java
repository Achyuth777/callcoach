package com.callcoach.ai.llm.gemini;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Parses one line of Gemini's {@code streamGenerateContent?alt=sse} response. Ported from the Phase 0 spike. */
final class GeminiSse {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    /** Text of the line (thought parts skipped) and the token counts, when the line carries them. */
    record Chunk(String text, long promptTokens, long outputTokens) {
        static final Chunk EMPTY = new Chunk("", -1, -1);
    }

    private GeminiSse() {
    }

    static Chunk parse(String line) {
        if (!line.startsWith("data:")) {
            return Chunk.EMPTY;
        }
        try {
            JsonNode root = JSON.readTree(line.substring(5).trim());
            StringBuilder text = new StringBuilder();
            for (JsonNode part : root.path("candidates").path(0).path("content").path("parts")) {
                if (!part.path("thought").asBoolean(false)) {
                    text.append(part.path("text").asString(""));
                }
            }
            JsonNode usage = root.path("usageMetadata");
            return new Chunk(text.toString(), usage.path("promptTokenCount").asLong(-1),
                    usage.path("candidatesTokenCount").asLong(-1));
        } catch (JacksonException malformed) {
            return Chunk.EMPTY;
        }
    }
}
