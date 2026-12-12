package com.callcoach.interview.domain;

/** FR-60: a user can have one live interview at a time; mapped to 409. */
public class AnotherInterviewLiveException extends RuntimeException {

    public AnotherInterviewLiveException() {
        super("Another interview is in progress");
    }
}
