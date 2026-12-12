package com.callcoach.ai.llm;

import java.util.List;

/**
 * One interviewer call: the system prompt and the conversation so far, oldest first. The last message is the
 * candidate's (or the opening instruction, for the greeting).
 */
public record LlmRequest(String systemPrompt, List<Message> messages, int maxOutputTokens, double temperature) {

    public LlmRequest {
        messages = List.copyOf(messages);
        if (messages.isEmpty()) {
            throw new IllegalArgumentException("At least one message is needed");
        }
    }

    public enum Speaker { CANDIDATE, INTERVIEWER }

    public record Message(Speaker speaker, String text) {
    }
}
