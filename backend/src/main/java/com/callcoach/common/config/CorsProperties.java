package com.callcoach.common.config;

import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * CORS for a frontend hosted on another origin.
 *
 * @param allowedOrigins origins that may call the API with cookies; empty (the default) turns CORS off
 */
@ConfigurationProperties("callcoach.cors")
public record CorsProperties(List<String> allowedOrigins) {

    public CorsProperties {
        allowedOrigins = allowedOrigins == null ? List.of()
                : allowedOrigins.stream().map(String::strip).filter(origin -> !origin.isEmpty()).toList();
        if (allowedOrigins.stream().anyMatch(origin -> origin.contains("*"))) {
            // With credentials, a wildcard would let any site act as the signed-in user.
            throw new IllegalArgumentException("CORS_ALLOWED_ORIGINS must list exact origins, without *");
        }
    }
}
