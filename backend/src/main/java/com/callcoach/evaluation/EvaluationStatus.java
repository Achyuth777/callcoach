package com.callcoach.evaluation;

public enum EvaluationStatus {
    /** Waiting for the worker: first attempt, or between attempts. */
    PENDING,
    RUNNING,
    COMPLETED,
    /** The candidate said too little for a fair score. Final. */
    NOT_ENOUGH_TO_EVALUATE,
    /** Out of automatic attempts; the user can retry. */
    FAILED
}
