package com.callcoach.auth.verify;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.auth.link.EmailedLinks;
import com.callcoach.auth.link.InvalidEmailLinkException;
import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.user.domain.User;
import com.callcoach.user.domain.UserRepository;

/** Proves that the account's address belongs to the person who registered it. */
@Service
public class EmailVerificationService {

    private static final Logger log = LoggerFactory.getLogger(EmailVerificationService.class);
    private static final Duration LIFETIME = Duration.ofHours(24);
    private static final int EMAILS_PER_HOUR = 3;

    private final UserRepository users;
    private final EmailedLinks links;
    private final Clock clock = Clock.systemUTC();
    private final TokenBucketRateLimiter perAccount =
            new TokenBucketRateLimiter(EMAILS_PER_HOUR, Duration.ofHours(1), clock);

    public EmailVerificationService(UserRepository users, EmailedLinks links) {
        this.users = users;
        this.links = links;
    }

    /** Emails a confirmation link to an account that still needs one. Returns at once. */
    public void sendLink(UUID userId) {
        users.findById(userId).filter(user -> !user.isEmailVerified()).ifPresent(user -> {
            TokenBucketRateLimiter.Decision decision = perAccount.tryAcquire(userId.toString());
            if (!decision.allowed()) {
                throw new RateLimitExceededException(decision.retryAfterSeconds());
            }
            links.later(() -> send(user));
        });
    }

    private void send(User user) {
        boolean sent = links.send(EmailedLinks.Purpose.EMAIL_VERIFICATION, user.getId(), user.getEmail(), LIFETIME,
                "Confirm your CallCoach email", """
                Someone, we hope you, created a CallCoach account with this address.

                Confirm it here. The link works once, for 24 hours:
                %s

                If this was not you, ignore this email.
                """);
        log.info("email_verification.{} userId={}", sent ? "sent" : "dropped reason=limit", user.getId());
    }

    @Transactional
    public void verify(String token) {
        User user = links.redeem(EmailedLinks.Purpose.EMAIL_VERIFICATION, token)
                .flatMap(users::findById)
                .orElseThrow(InvalidEmailLinkException::new);
        user.verifyEmail(clock.instant());
        log.info("email_verification.completed userId={}", user.getId());
    }
}
