package com.callcoach.interview.domain;

/** A live interview cannot be deleted; mapped to 409. */
public class InterviewInProgressException extends RuntimeException {

    public InterviewInProgressException() {
        super("Interview in progress");
    }
}
