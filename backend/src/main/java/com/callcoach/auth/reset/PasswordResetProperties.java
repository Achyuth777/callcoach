package com.callcoach.auth.reset;

import java.net.URI;
import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Positive;

/**
 * @param appUrl        where the frontend is. Links are built from this and never from the request, whose host header
 *                      a stranger controls.
 * @param emailsPerHour for one account, so that nobody can flood another person's inbox
 * @param emailsPerDay  for everyone together, below the email provider's free daily limit
 */
@Validated
@ConfigurationProperties("callcoach.password-reset")
public record PasswordResetProperties(
        @DefaultValue("http://localhost:5173") URI appUrl,
        @DefaultValue("30m") Duration lifetime,
        @DefaultValue("3") @Positive int emailsPerHour,
        @DefaultValue("200") @Positive int emailsPerDay) { }
