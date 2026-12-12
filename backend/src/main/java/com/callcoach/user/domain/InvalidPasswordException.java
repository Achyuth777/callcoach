package com.callcoach.user.domain;

/** The password breaks {@link PasswordPolicy}; mapped to HTTP 400 on the {@code password} field. */
public class InvalidPasswordException extends RuntimeException {

    public InvalidPasswordException(String message) {
        super(message);
    }
}
