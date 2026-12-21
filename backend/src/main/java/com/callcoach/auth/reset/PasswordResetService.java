package com.callcoach.auth.reset;

import java.time.Clock;
import java.time.Duration;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.auth.SignedOut;
import com.callcoach.auth.link.EmailedLinks;
import com.callcoach.auth.link.InvalidEmailLinkException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.user.domain.PasswordPolicy;
import com.callcoach.user.domain.User;
import com.callcoach.user.domain.UserRepository;
import com.callcoach.user.domain.UserService;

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
    private final EmailedLinks links;
    private final PasswordResetProperties properties;
    private final ApplicationEventPublisher events;
    private final TokenBucketRateLimiter perAccount;
    private final Clock clock = Clock.systemUTC();

    public PasswordResetService(UserRepository users, JdbcTemplate jdbc, PasswordEncoder passwordEncoder,
                                EmailedLinks links, PasswordResetProperties properties,
                                ApplicationEventPublisher events) {
        this.users = users;
        this.jdbc = jdbc;
        this.passwordEncoder = passwordEncoder;
        this.links = links;
        this.properties = properties;
        this.events = events;
        this.perAccount = new TokenBucketRateLimiter(properties.emailsPerHour(), Duration.ofHours(1), clock);
    }

    /** Sends a link to this address if it has an account. Returns at once either way. */
    public void requestLink(String address) {
        String normalized = UserService.normalizeEmail(address);
        links.later(() -> users.findByEmail(normalized).ifPresent(this::sendLink));
    }

    private void sendLink(User user) {
        boolean sent = perAccount.tryAcquire(user.getId().toString()).allowed()
                && links.send(EmailedLinks.Purpose.PASSWORD_RESET, user.getId(), user.getEmail(), properties.lifetime(),
                        "Reset your CallCoach password", """
                        Someone asked to reset the password of your CallCoach account.

                        Choose a new password here. The link works once, for %d minutes:
                        %%s

                        If this was not you, ignore this email: your password has not changed.
                        """.formatted(properties.lifetime().toMinutes()));
        log.info("password_reset.{} userId={}", sent ? "sent" : "dropped reason=limit", user.getId());
    }

    /**
     * Uses up the link, stores the new password and signs the account out everywhere. It also verifies the address:
     * only its owner can have read the link.
     */
    @Transactional
    public void reset(String token, String newPassword) {
        PasswordPolicy.check(newPassword); // first, so that a weak password does not use up the link
        User user = links.redeem(EmailedLinks.Purpose.PASSWORD_RESET, token)
                .flatMap(users::findById)
                .orElseThrow(InvalidEmailLinkException::new);
        user.changePasswordHash(passwordEncoder.encode(newPassword));
        user.verifyEmail(clock.instant());
        String principal = user.getId().toString();
        jdbc.queryForList("SELECT session_id FROM spring_session WHERE principal_name = ?", String.class, principal)
                .forEach(sessionId -> events.publishEvent(new SignedOut(sessionId.strip()))); // closes live interviews
        jdbc.update("DELETE FROM spring_session WHERE principal_name = ?", principal);
        log.info("password_reset.completed userId={}", user.getId());
    }
}
