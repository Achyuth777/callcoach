package com.callcoach.user.domain;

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

    private final UserRepository users;
    private final PasswordEncoder passwordEncoder;
    private final ConsentProperties consent;
    private final EmailVerificationProperties verification;
    private final Clock clock = Clock.systemUTC();

    public UserService(UserRepository users, PasswordEncoder passwordEncoder, ConsentProperties consent,
                       EmailVerificationProperties verification) {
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
