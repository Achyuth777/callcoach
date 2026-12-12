package com.callcoach.interview.domain;

/** The interview does not exist or belongs to someone else. Both give 404, so ids cannot be probed. */
public class InterviewNotFoundException extends RuntimeException {

    public InterviewNotFoundException() {
        super("Interview not found");
    }
}
