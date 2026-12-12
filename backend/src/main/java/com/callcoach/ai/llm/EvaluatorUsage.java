package com.callcoach.ai.llm;

/** What an evaluation cost, for the usage ledger (FR-61): HTTP requests and tokens as the provider counts them. */
public record EvaluatorUsage(int requests, long inputTokens, long outputTokens) {

    public static final EvaluatorUsage NONE = new EvaluatorUsage(0, 0, 0);

    public EvaluatorUsage plus(EvaluatorUsage other) {
        return new EvaluatorUsage(requests + other.requests, inputTokens + other.inputTokens,
                outputTokens + other.outputTokens);
    }
}
