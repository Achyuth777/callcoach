package com.callcoach.interview.domain;

/** FR-2: no interview before the current consent text is accepted; mapped to 403. */
public class ConsentRequiredException extends RuntimeException {

    public ConsentRequiredException() {
        super("Consent required");
    }
}
