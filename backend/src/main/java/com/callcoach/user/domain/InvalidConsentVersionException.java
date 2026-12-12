package com.callcoach.user.domain;

/** The client accepted a consent text that is not the current one; mapped to HTTP 400. */
public class InvalidConsentVersionException extends RuntimeException {

    public InvalidConsentVersionException() {
        super("Consent version is not the current one");
    }
}
