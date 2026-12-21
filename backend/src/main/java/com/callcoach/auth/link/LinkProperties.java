package com.callcoach.auth.link;

import java.net.URI;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Positive;

/**
 * @param appUrl       where the frontend is. Links are built from this and never from the request, whose host header
 *                     a stranger controls.
 * @param emailsPerDay for everyone together, below the email provider's free daily limit
 */
@Validated
@ConfigurationProperties("callcoach.links")
public record LinkProperties(
        @DefaultValue("http://localhost:5173") URI appUrl,
        @DefaultValue("250") @Positive int emailsPerDay) { }
