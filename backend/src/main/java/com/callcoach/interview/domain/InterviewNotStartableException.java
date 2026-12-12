package com.callcoach.interview.domain;

/** Only a {@code CREATED} interview can start; mapped to 409. */
public class InterviewNotStartableException extends RuntimeException {

    public InterviewNotStartableException() {
        super("Interview cannot be started");
    }
}
