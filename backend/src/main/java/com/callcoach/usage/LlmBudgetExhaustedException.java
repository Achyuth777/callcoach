package com.callcoach.usage;

/** Today's free LLM quota has no room for another interview. */
public class LlmBudgetExhaustedException extends RuntimeException {

    public LlmBudgetExhaustedException() {
        super("Daily LLM budget used up");
    }
}
