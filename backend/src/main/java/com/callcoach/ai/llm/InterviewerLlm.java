package com.callcoach.ai.llm;

/**
 * Streams the interviewer's next reply (ARCHITECTURE §7.3). Implementations call the listener from their own
 * thread; the live session posts those callbacks to its mailbox. Exactly one of {@code onComplete} or
 * {@code onError} is called, unless the call is cancelled first.
 */
public interface InterviewerLlm {

    Cancellable streamReply(LlmRequest request, ReplyListener listener);

    /** Provider name for the usage ledger and logs, e.g. {@code GEMINI}. */
    String provider();

    /** The model a new session should record; the reply may still come from the fallback model. */
    String primaryModel();

    /** False when the provider cannot work at all (for example, no API key), so a session is not started. */
    default boolean available() {
        return true;
    }
}
