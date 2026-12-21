package com.callcoach.auth.link;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.util.Base64;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.email.EmailSender;

import jakarta.annotation.PreDestroy;

/** Single-use links sent by email, for password reset and email verification. Only a hash of each token is kept. */
@Component
public class EmailedLinks {

    /** Each purpose has its own table, so a link for one never works for the other. */
    public enum Purpose {
        PASSWORD_RESET("password_reset_tokens", "/reset-password"),
        EMAIL_VERIFICATION("email_verification_tokens", "/verify-email");

        private final String table;
        private final String page;

        Purpose(String table, String page) {
            this.table = table;
            this.page = page;
        }
    }

    private static final Logger log = LoggerFactory.getLogger(EmailedLinks.class);

    private final JdbcTemplate jdbc;
    private final EmailSender email;
    private final LinkProperties properties;
    private final TokenBucketRateLimiter daily;
    private final SecureRandom random = new SecureRandom();
    private final Clock clock = Clock.systemUTC();
    // One sender and a short queue: a flood of requests is dropped, not piled up.
    private final ExecutorService background =
            new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(50));

    public EmailedLinks(JdbcTemplate jdbc, EmailSender email, LinkProperties properties) {
        this.jdbc = jdbc;
        this.email = email;
        this.properties = properties;
        this.daily = new TokenBucketRateLimiter(properties.emailsPerDay(), Duration.ofDays(1), clock);
    }

    /** Runs the task later, so that the caller's answer takes the same time whatever the task finds. */
    public void later(Runnable task) {
        try {
            background.execute(() -> {
                try {
                    task.run();
                } catch (RuntimeException e) {
                    log.warn("email_link.failed error={}", e.getClass().getSimpleName()
                            + (e instanceof IllegalStateException ? ": " + e.getMessage() : ""));
                }
            });
        } catch (RuntimeException queueFull) {
            log.warn("email_link.dropped reason=busy");
        }
    }

    /**
     * Emails a new link, which replaces the account's last one for the same purpose.
     *
     * @param text the message, with {@code %s} where the link goes
     * @return false when today's emails are used up
     */
    public boolean send(Purpose purpose, UUID userId, String address, Duration lifetime, String subject, String text) {
        if (!daily.tryAcquire("all").allowed()) {
            return false;
        }
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        OffsetDateTime now = now();
        jdbc.update("DELETE FROM " + purpose.table + " WHERE expires_at < ?", now);
        jdbc.update("INSERT INTO " + purpose.table + " (token_hash, user_id, expires_at) VALUES (?, ?, ?) "
                + "ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at",
                hash(token), userId, now.plus(lifetime));
        // In the fragment, which a browser never sends to a server: it stays out of hosting logs.
        String link = properties.appUrl().toString().replaceAll("/+$", "") + purpose.page + "#token=" + token;
        email.send(address, subject, text.formatted(link));
        return true;
    }

    /** Uses up the link. Empty when it is unknown, used or out of date. */
    public Optional<UUID> redeem(Purpose purpose, String token) {
        List<UUID> owner = jdbc.query(
                "DELETE FROM " + purpose.table + " WHERE token_hash = ? AND expires_at > ? RETURNING user_id",
                (row, n) -> row.getObject(1, UUID.class), hash(token), now());
        return owner.stream().findFirst();
    }

    private OffsetDateTime now() {
        return OffsetDateTime.ofInstant(clock.instant(), ZoneOffset.UTC);
    }

    private static String hash(String token) {
        try {
            return HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(token.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }

    @PreDestroy
    void stop() {
        background.shutdown();
    }
}
