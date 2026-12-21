package com.callcoach.auth.reset;

import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Positive;

/** @param emailsPerHour for one account, so that nobody can flood another person's inbox */
@Validated
@ConfigurationProperties("callcoach.password-reset")
public record PasswordResetProperties(
        @DefaultValue("30m") Duration lifetime,
        @DefaultValue("3") @Positive int emailsPerHour) { }
