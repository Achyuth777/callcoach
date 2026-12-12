package com.callcoach.user.domain;

/** The signed-in user no longer exists (for example, deleted from another session); mapped to HTTP 401. */
public class UserNotFoundException extends RuntimeException {

    public UserNotFoundException() {
        super("User not found");
    }
}
