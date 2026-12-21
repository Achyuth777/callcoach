package com.callcoach.user.domain;

import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.config.GuestProperties;
import java.time.Instant;
import java.time.Duration;
import java.time.Clock;
import java.util.Locale;
import java.util.Optional;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.common.config.ConsentProperties;
import com.callcoach.common.config.EmailVerificationProperties;

@Service
public class UserService {

    public static final String GUEST_DOMAIN = "@guest.invalid";

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ConsentProperties consent;
    private final EmailVerificationProperties verification;
    private final GuestProperties guests;
    private final Clock clock = Clock.systemUTC();

    public UserService(UserRepository users, PasswordEncoder passwordEncoder, ConsentProperties consent,
                       EmailVerificationProperties verification,
                       GuestProperties guests) {
        this.guests = guests;
        this.verification = verification;
        this.users = users;
        this.passwordEncoder = passwordEncoder;
        this.consent = consent;
    }

    /** Emails are compared case-insensitively: stored trimmed and lower-cased. */
    public static String normalizeEmail(String email) {
        return email.trim().toLowerCase(Locale.ROOT);
    }

    @Transactional
    public User register(String email, String rawPassword, String displayName) {
        PasswordPolicy.check(rawPassword);
        String normalized = normalizeEmail(email);
        if (users.existsByEmail(normalized)) {
            throw new EmailAlreadyRegisteredException();
        }
        try {
            return users.saveAndFlush(new User(normalized, passwordEncoder.encode(rawPassword), displayName.trim()));
        } catch (DataIntegrityViolationException raceWithAnotherRegistration) {
            throw new EmailAlreadyRegisteredException();
        }
    }

    /** A new demo account, unless today's places for everyone are taken (429). */
    @Transactional
    public User createGuest() {
        users.lockGuestCreation();
        Instant now = clock.instant();
        Instant since = now.minus(Duration.ofHours(24));
        if (users.countByIsGuestTrueAndCreatedAtAfter(since) >= guests.maxPerDay()) {
            Instant oldest = users.oldestGuestSince(since);
            long wait = oldest == null ? 3600 : Duration.between(since, oldest).toSeconds() + 1;
            throw new RateLimitExceededException(wait);
        }
        String email = "guest-" + UUID.randomUUID() + GUEST_DOMAIN;
        // A random password nobody is told: the account can only be used through the session it starts with.
        return users.saveAndFlush(User.guest(email, passwordEncoder.encode(UUID.randomUUID().toString()), now));
    }

    @Transactional(readOnly = true)
    public Optional<User> findById(UUID id) {
        return users.findById(id);
    }

    @Transactional
    public void recordConsent(UUID userId, String version) {
        if (!consent.currentVersion().equals(version)) {
            throw new InvalidConsentVersionException();
        }
        User user = users.findById(userId).orElseThrow(UserNotFoundException::new);
        user.recordConsent(version, clock.instant());
    }

    public boolean emailVerificationRequired(User user) {
        return verification.required() && !user.isEmailVerified();
    }

    public boolean consentRequired(User user) {
        return !user.hasConsentedTo(consent.currentVersion());
    }
}
