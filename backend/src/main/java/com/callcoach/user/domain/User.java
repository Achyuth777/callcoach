package com.callcoach.user.domain;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;

/** A registered user (table {@code users}, migration V2). Never returned from controllers: use DTOs. */
@Entity
@Table(name = "users")
public class User {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(nullable = false)
    private String email;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(nullable = false)
    private String role = "USER";

    @Column(name = "consent_version")
    private String consentVersion;

    @Column(name = "consented_at")
    private Instant consentedAt;

    @Column(name = "email_verified_at")
    private Instant emailVerifiedAt;

    @Column(name = "is_guest", nullable = false, updatable = false)
    private boolean isGuest;

    @Column(name = "daily_interview_limit", nullable = false)
    private int dailyInterviewLimit = 3;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    protected User() {
        // for JPA
    }

    public User(String email, String passwordHash, String displayName) {
        this.email = email;
        this.passwordHash = passwordHash;
        this.displayName = displayName;
    }

    /** A demo visitor: one interview, deleted after a day. Its address is never emailed, so it counts as verified. */
    public static User guest(String email, String passwordHash, Instant now) {
        User user = new User(email, passwordHash, "Guest");
        user.isGuest = true;
        user.dailyInterviewLimit = 1;
        user.emailVerifiedAt = now;
        return user;
    }

    @PrePersist
    void onCreate() {
        createdAt = Instant.now();
        updatedAt = createdAt;
    }

    @PreUpdate
    void onUpdate() {
        updatedAt = Instant.now();
    }

    public void recordConsent(String version, Instant at) {
        this.consentVersion = version;
        this.consentedAt = at;
    }

    public void changePasswordHash(String newHash) {
        this.passwordHash = newHash;
    }

    public void verifyEmail(Instant at) {
        if (emailVerifiedAt == null) {
            emailVerifiedAt = at;
        }
    }

    public boolean isEmailVerified() {
        return emailVerifiedAt != null;
    }

    public boolean hasConsentedTo(String version) {
        return version.equals(consentVersion);
    }

    public boolean isGuest() { return isGuest; }
    public UUID getId() { return id; }
    public String getEmail() { return email; }
    public String getPasswordHash() { return passwordHash; }
    public String getDisplayName() { return displayName; }
    public String getRole() { return role; }
    public String getConsentVersion() { return consentVersion; }
    public Instant getConsentedAt() { return consentedAt; }
    public int getDailyInterviewLimit() { return dailyInterviewLimit; }
    public Instant getCreatedAt() { return createdAt; }
}
