package com.callcoach.email;

/** Sends one plain-text email. Implementations throw when the message was not accepted. */
public interface EmailSender {

    void send(String to, String subject, String text);
}
