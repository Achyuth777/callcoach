package com.callcoach.evaluation;

/** The interview has no evaluation: it has not ended, or it ended before evaluations existed. */
public class EvaluationNotFoundException extends RuntimeException {

    public EvaluationNotFoundException() {
        super("Evaluation not found");
    }
}
