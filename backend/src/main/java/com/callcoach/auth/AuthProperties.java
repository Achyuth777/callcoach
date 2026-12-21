package com.callcoach.auth;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Positive;

/**
 * Per-client-address limits for callers who are not signed in (ARCHITECTURE §8, abuse protection).
 *
 * @param newSessionsPerMinute requests that would each create a session row in the database
 */
@Validated
@ConfigurationProperties("callcoach.auth")
public record AuthProperties(
        @DefaultValue("10") @Positive int loginAttemptsPerMinute,
        @DefaultValue("5") @Positive int registrationsPerHour,
        @DefaultValue("60") @Positive int newSessionsPerMinute,
        @DefaultValue("5") @Positive int resetRequestsPerHour,
        @DefaultValue("3") @Positive int guestSessionsPerHour) { }
