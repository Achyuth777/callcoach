package com.callcoach.spike;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import org.junit.jupiter.api.Test;

class GeminiSseTest {

    @Test
    void extractsTextFromADataLine() {
        String line = "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Hello \"},{\"text\":\"there\"}],\"role\":\"model\"}}]}";
        assertEquals("Hello there", GeminiSse.textOf(line));
    }

    @Test
    void ignoresNonDataLinesAndEmptyCandidates() {
        assertEquals("", GeminiSse.textOf(""));
        assertEquals("", GeminiSse.textOf(": keep-alive"));
        assertEquals("", GeminiSse.textOf("data: {\"usageMetadata\":{\"totalTokenCount\":10}}"));
    }

    @Test
    void skipsThoughtParts() {
        String line = "data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"thinking\",\"thought\":true},{\"text\":\"Answer\"}]}}]}";
        assertEquals("Answer", GeminiSse.textOf(line));
    }

    @Test
    void detectsTheEndOfTheFirstSentence() {
        assertTrue(GeminiSse.hasCompleteSentence("Thanks for that. What"));
        assertTrue(GeminiSse.hasCompleteSentence("Why did you choose it?"));
        assertFalse(GeminiSse.hasCompleteSentence("I see, so the main"));
        assertFalse(GeminiSse.hasCompleteSentence("Version 2.5 is"));
    }
}
