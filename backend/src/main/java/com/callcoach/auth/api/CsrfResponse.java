package com.callcoach.auth.api;

/** The SPA sends {@code token} in the {@code headerName} header on every state-changing request. */
public record CsrfResponse(String token, String headerName) { }
