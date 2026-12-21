package com.callcoach.common.config;

import java.net.URI;
import java.net.URISyntaxException;
import java.util.Map;

import org.springframework.boot.EnvironmentPostProcessor;
import org.springframework.boot.SpringApplication;
import org.springframework.core.Ordered;
import org.springframework.core.env.ConfigurableEnvironment;
import org.springframework.core.env.MapPropertySource;

/**
 * Accepts the connection string Neon hands out ({@code postgresql://user:password@host/database?...}) when
 * {@code DB_URL} is not set, and turns it into the {@code DB_*} settings. The direct (unpooled) string is preferred:
 * Flyway migrates on start-up and the app keeps its own connection pool.
 */
public class NeonDatabaseUrl implements EnvironmentPostProcessor, Ordered {

    @Override
    public void postProcessEnvironment(ConfigurableEnvironment environment, SpringApplication application) {
        String url = environment.getProperty("DATABASE_URL_UNPOOLED", environment.getProperty("DATABASE_URL", ""));
        if (!environment.getProperty("DB_URL", "").isBlank() || url.isBlank()) {
            return;
        }
        environment.getPropertySources().addFirst(new MapPropertySource("neonDatabaseUrl", settings(url)));
    }

    static Map<String, Object> settings(String connectionString) {
        URI uri;
        try {
            // Hosting dashboards keep the quotes that surround a value in a .env file.
            uri = new URI(connectionString.strip().replaceAll("^[\"']|[\"']$", ""));
        } catch (URISyntaxException e) {
            throw invalid(); // without the cause: its message repeats the value, password included
        }
        String userInfo = uri.getUserInfo();
        if (uri.getScheme() == null || !uri.getScheme().startsWith("postgres") || userInfo == null
                || !userInfo.contains(":")) {
            throw invalid();
        }
        String[] user = userInfo.split(":", 2);
        String port = uri.getPort() < 0 ? "" : ":" + uri.getPort();
        // The JDBC driver spells this one parameter differently.
        String query = uri.getRawQuery() == null ? ""
                : "?" + uri.getRawQuery().replace("channel_binding=", "channelBinding=");
        return Map.of(
                "DB_URL", "jdbc:postgresql://" + uri.getHost() + port + uri.getRawPath() + query,
                "DB_USERNAME", user[0],
                "DB_PASSWORD", user[1]);
    }

    /** Never echoes the value: it holds the password. */
    private static IllegalStateException invalid() {
        return new IllegalStateException("DATABASE_URL must look like postgresql://user:password@host/database");
    }

    /** After the configuration files (backend/.env included) have been read. */
    @Override
    public int getOrder() {
        return Ordered.LOWEST_PRECEDENCE;
    }
}
