package com.callcoach.ai.llm.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GeminiSseTest {

    @Test
    void readsTextAndSkipsThoughtParts() {
        GeminiSse.Chunk chunk = GeminiSse.parse("""
                data: {"candidates":[{"content":{"parts":[{"text":"hmm","thought":true},{"text":"Hello"}]}}]}""");
        assertThat(chunk.text()).isEqualTo("Hello");
        assertThat(chunk.promptTokens()).isEqualTo(-1);
    }

    @Test
    void readsTokenCounts() {
        GeminiSse.Chunk chunk = GeminiSse.parse("""
                data: {"candidates":[{"content":{"parts":[{"text":"."}]}}],"usageMetadata":{"promptTokenCount":120,"candidatesTokenCount":42}}""");
        assertThat(chunk.promptTokens()).isEqualTo(120);
        assertThat(chunk.outputTokens()).isEqualTo(42);
    }

    @Test
    void ignoresBlankCommentAndMalformedLines() {
        assertThat(GeminiSse.parse("")).isEqualTo(GeminiSse.Chunk.EMPTY);
        assertThat(GeminiSse.parse(": keep-alive")).isEqualTo(GeminiSse.Chunk.EMPTY);
        assertThat(GeminiSse.parse("data: {not json")).isEqualTo(GeminiSse.Chunk.EMPTY);
    }
}
