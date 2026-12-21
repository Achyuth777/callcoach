package com.callcoach.auth.reset;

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
import java.util.UUID;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.auth.SignedOut;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.email.EmailSender;
import com.callcoach.user.domain.PasswordPolicy;
import com.callcoach.user.domain.User;
import com.callcoach.user.domain.UserRepository;
import com.callcoach.user.domain.UserService;

import jakarta.annotation.PreDestroy;

/**
 * Forgot password. Asking for a link looks the same from outside whether or not the address has an account: the
 * lookup and the email happen in the background.
 */
@Service
public class PasswordResetService {

    private static final Logger log = LoggerFactory.getLogger(PasswordResetService.class);

    private final UserRepository users;
    private final JdbcTemplate jdbc;
    private final PasswordEncoder passwordEncoder;
    private final EmailSender email;
    private final PasswordResetProperties properties;
    private final ApplicationEventPublisher events;
    private final TokenBucketRateLimiter perAccount;
    private final TokenBucketRateLimiter overall;
    private final SecureRandom random = new SecureRandom();
    private final Clock clock = Clock.systemUTC();
    // One sender and a short queue: a flood of requests is dropped, not piled up.
    private final ExecutorService background =
            new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(50));

    public PasswordResetService(UserRepository users, JdbcTemplate jdbc, PasswordEncoder passwordEncoder,
                                EmailSender email, PasswordResetProperties properties,
                                ApplicationEventPublisher events) {
        this.users = users;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.email = email;
        this.properties = properties;
        this.events = events;
        this.perAccount = new TokenBucketRateLimiter(properties.emailsPerHour(), Duration.ofHours(1), clock);
        this.overall = new TokenBucketRateLimiter(properties.emailsPerDay(), Duration.ofDays(1), clock);
    }

    /** Sends a link to this address if it has an account. Returns at once either way. */
    public void requestLink(String address) {
        String normalized = UserService.normalizeEmail(address);
        try {
            background.execute(() -> sendLink(normalized));
        } catch (RuntimeException queueFull) {
            log.warn("password_reset.dropped reason=busy");
        }
    }

    private void sendLink(String address) {
        User user = null;
        try {
            user = users.findByEmail(address).orElse(null);
            if (user == null) {
                return;
            }
            if (!perAccount.tryAcquire(user.getId().toString()).allowed() || !overall.tryAcquire("all").allowed()) {
                log.warn("password_reset.dropped reason=limit userId={}", user.getId());
                return;
            }
            byte[] bytes = new byte[32];
            random.nextBytes(bytes);
            String token = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
            OffsetDateTime now = now();
            jdbc.update("DELETE FROM password_reset_tokens WHERE expires_at < ?", now);
            // A new link replaces the last one.
            jdbc.update("""
                    INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)
                    ON CONFLICT (user_id) DO UPDATE SET token_hash = excluded.token_hash, expires_at = excluded.expires_at
                    """, hash(token), user.getId(), now.plus(properties.lifetime()));
            // In the fragment, which a browser never sends to a server: it stays out of hosting logs.
            String link = properties.appUrl().toString().replaceAll("/+$", "") + "/reset-password#token=" + token;
            email.send(address, "Reset your CallCoach password", """
                    Someone asked to reset the password of your CallCoach account.

                    Choose a new password here. The link works once, for %d minutes:
                    %s

                    If this was not you, ignore this email: your password has not changed.
                    """.formatted(properties.lifetime().toMinutes(), link));
            log.info("password_reset.sent userId={}", user.getId());
        } catch (RuntimeException e) {
            log.warn("password_reset.failed userId={} error={}", user == null ? "-" : user.getId(),
                    e.getClass().getSimpleName() + (e instanceof IllegalStateException ? ": " + e.getMessage() : ""));
        }
    }

    /** Uses up the link, stores the new password and signs the account out everywhere. */
    @Transactional
    public void reset(String token, String newPassword) {
        PasswordPolicy.check(newPassword); // first, so that a weak password does not use up the link
        List<UUID> owner = jdbc.query(
                "DELETE FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ? RETURNING user_id",
                (row, n) -> row.getObject(1, UUID.class), hash(token), now());
        User user = owner.isEmpty() ? null : users.findById(owner.get(0)).orElse(null);
        if (user == null) {
            throw new InvalidResetLinkException();
        }
        user.changePasswordHash(passwordEncoder.encode(newPassword));
        String principal = user.getId().toString();
        jdbc.queryForList("SELECT session_id FROM spring_session WHERE principal_name = ?", String.class, principal)
                .forEach(sessionId -> events.publishEvent(new SignedOut(sessionId.strip()))); // closes live interviews
        jdbc.update("DELETE FROM spring_session WHERE principal_name = ?", principal);
        log.info("password_reset.completed userId={}", user.getId());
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
