package com.callcoach.evaluation;

public class EvaluationNotRetryableException extends RuntimeException {

    public EvaluationNotRetryableException() {
        super("Only a failed evaluation can be retried");
    }
}
