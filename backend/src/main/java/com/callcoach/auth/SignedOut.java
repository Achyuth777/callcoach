package com.callcoach.auth;

/** Event: this HTTP session was signed out. Anything still open for it must stop. */
public record SignedOut(String sessionId) {
}
