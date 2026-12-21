package com.callcoach.email;

import java.net.URI;
import java.time.Duration;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param provider {@code brevo}, or {@code log} to print messages to the console on a developer's own computer
 * @param from     the sender address, which must be verified with the provider
 */
@ConfigurationProperties("callcoach.email")
public record EmailProperties(
        @DefaultValue("brevo") String provider,
        @DefaultValue("") String apiKey,
        @DefaultValue("") String from,
        @DefaultValue("CallCoach") String fromName,
        @DefaultValue("https://api.brevo.com/v3/smtp/email") URI endpoint,
        @DefaultValue("10s") Duration timeout) {

    @Override
    public String toString() { // never print the key
        return "EmailProperties[provider=" + provider + "]";
    }
}
