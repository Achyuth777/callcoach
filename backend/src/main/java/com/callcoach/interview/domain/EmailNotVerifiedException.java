package com.callcoach.interview.domain;

/** No interview before the account's address is confirmed; mapped to 403. */
public class EmailNotVerifiedException extends RuntimeException {

    public EmailNotVerifiedException() {
        super("Email not verified");
    }
}
