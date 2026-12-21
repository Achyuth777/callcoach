package com.callcoach.auth;

import java.util.List;

import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import com.callcoach.common.config.CorsProperties;

/** Which other origins may call the API. With none configured, nothing changes: same origin only. */
final class CorsPolicy {

    private CorsPolicy() {
    }

    static CorsConfigurationSource source(CorsProperties properties) {
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        if (properties.allowedOrigins().isEmpty()) {
            return source;
        }
        CorsConfiguration cors = new CorsConfiguration();
        cors.setAllowedOrigins(properties.allowedOrigins());
        cors.setAllowCredentials(true);
        cors.setAllowedMethods(List.of("GET", "HEAD", "POST", "PUT", "PATCH", "DELETE"));
        // X-CSRF-TOKEN is the header name that GET /api/v1/auth/csrf hands out.
        cors.setAllowedHeaders(List.of("Accept", "Content-Type", "X-CSRF-TOKEN"));
        cors.setExposedHeaders(List.of("X-Request-Id", "Retry-After"));
        cors.setMaxAge(3600L);
        source.registerCorsConfiguration("/api/**", cors);
        source.registerCorsConfiguration("/actuator/health", cors);
        return source;
    }
}
