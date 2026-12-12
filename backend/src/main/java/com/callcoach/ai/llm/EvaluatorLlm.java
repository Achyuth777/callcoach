package com.callcoach.ai.llm;

/** Produces the JSON of an evaluation report. Blocking; the caller validates the JSON. */
public interface EvaluatorLlm {

    EvaluatorReply evaluate(EvaluatorRequest request) throws EvaluatorLlmException;

    /** Provider name for the usage ledger and logs, e.g. {@code GEMINI}. */
    String provider();
}
