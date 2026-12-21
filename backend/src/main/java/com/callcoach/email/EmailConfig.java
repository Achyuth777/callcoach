package com.callcoach.email;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.Environment;
import org.springframework.core.env.Profiles;

import tools.jackson.databind.ObjectMapper;

@Configuration
class EmailConfig {

    private static final Logger log = LoggerFactory.getLogger(EmailConfig.class);

    @Bean
    EmailSender emailSender(EmailProperties properties, ObjectMapper json, Environment environment) {
        if ("log".equals(properties.provider())) {
            // The message holds a password reset link: never on a server, where others can read the log.
            if (environment.acceptsProfiles(Profiles.of("prod"))) {
                throw new IllegalStateException("MAIL_PROVIDER=log is for local development only.");
            }
            return (to, subject, text) -> log.info("email.printed_instead_of_sent\n{}\n{}", subject, text);
        }
        if (!"brevo".equals(properties.provider())) {
            throw new IllegalStateException("MAIL_PROVIDER must be brevo or log.");
        }
        if (properties.apiKey().isBlank() || properties.from().isBlank()) {
            log.warn("BREVO_API_KEY or MAIL_FROM is not set: password reset emails will not be sent");
            return (to, subject, text) -> {
                throw new IllegalStateException("Email is not configured");
            };
        }
        return new BrevoEmailSender(properties, json);
    }
}
