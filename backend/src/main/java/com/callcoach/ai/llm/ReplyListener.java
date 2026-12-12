package com.callcoach.ai.llm;

/** Receives one streamed reply. Called from the provider's thread, in order. */
public interface ReplyListener {

    /** A piece of reply text (may contain part of the control line; the caller filters it). */
    void onDelta(String text);

    void onComplete(LlmResult result);

    void onError(LlmFailure failure);
}
