package com.callcoach.common.config;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.NotBlank;

/**
 * FR-2 consent. {@code currentVersion} names the consent text the frontend shows; change it (in both places)
 * whenever that text changes, so every user is asked again.
 */
@Validated
@ConfigurationProperties("callcoach.consent")
public record ConsentProperties(@NotBlank String currentVersion) { }
