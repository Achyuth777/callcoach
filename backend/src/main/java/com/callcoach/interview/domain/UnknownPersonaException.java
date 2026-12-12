package com.callcoach.interview.domain;

/** The requested interviewer persona is not in the catalogue; mapped to a 400 field error on {@code personaKey}. */
public class UnknownPersonaException extends RuntimeException {

    public UnknownPersonaException() {
        super("Unknown persona");
    }
}
