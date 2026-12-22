package com.callcoach.user.domain;

/** Mapped to a generic HTTP 400 so registration cannot be used to discover whether an email is taken. */
public class EmailAlreadyRegisteredException extends RuntimeException {

    public EmailAlreadyRegisteredException() {
        super("Email already registered");
    }
}
