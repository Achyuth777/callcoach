package com.callcoach.user.domain;

/** Something a demo guest may not do; mapped to 403 with this message. */
public class GuestRestrictionException extends RuntimeException {

    public GuestRestrictionException(String message) {
        super(message);
    }
}
