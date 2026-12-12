package com.callcoach.ai.llm;

/** No report could be produced. {@code reason} is a short machine-readable cause, as in {@link LlmFailure}. */
public class EvaluatorLlmException extends Exception {

    private final String reason;
    private final boolean retryable;
    private final transient EvaluatorUsage usage;

    public EvaluatorLlmException(String reason, boolean retryable, EvaluatorUsage usage) {
        super(reason);
        this.reason = reason;
        this.retryable = retryable;
        this.usage = usage;
    }

    public String reason() {
        return reason;
    }

    /** Whether trying again later can help. */
    public boolean retryable() {
        return retryable;
    }

    public EvaluatorUsage usage() {
        return usage;
    }
}
