package com.callcoach.interview.domain;

import java.time.Instant;
import java.util.UUID;

import org.hibernate.annotations.UuidGenerator;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One mock interview (table {@code interviews}, migration V3). Never returned from controllers: use DTOs.
 * Columns written only by the live session (question plan, heartbeat, active seconds) are updated with SQL by it.
 */
@Entity
@Table(name = "interviews")
public class Interview {

    @Id
    @GeneratedValue
    @UuidGenerator(style = UuidGenerator.Style.VERSION_7)
    private UUID id;

    @Column(name = "user_id", nullable = false, updatable = false)
    private UUID userId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private InterviewType type;

    @Column(name = "target_role", nullable = false, updatable = false)
    private String targetRole;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private Seniority seniority;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, updatable = false)
    private Difficulty difficulty;

    @Column(name = "persona_key", nullable = false, updatable = false)
    private String personaKey;

    @Column(name = "planned_duration_seconds", nullable = false, updatable = false)
    private int plannedDurationSeconds;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private InterviewStatus status = InterviewStatus.CREATED;

    @Column(name = "prompt_version")
    private String promptVersion;

    @Column(name = "llm_model")
    private String llmModel;

    @Column(name = "started_at")
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    protected Interview() {
        // for JPA
    }

    public Interview(UUID userId, InterviewSpec spec, Instant createdAt) {
        this.userId = userId;
        this.type = spec.type();
        this.targetRole = spec.targetRole();
        this.seniority = spec.seniority();
        this.difficulty = spec.difficulty();
        this.personaKey = spec.personaKey();
        this.plannedDurationSeconds = spec.durationMinutes() * 60;
        this.createdAt = createdAt;
    }

    /** {@code CREATED → IN_PROGRESS}. The caller has checked ownership, consent and the daily limit. */
    public void start(Instant now, String promptVersion, String llmModel) {
        if (status != InterviewStatus.CREATED) {
            throw new InterviewNotStartableException();
        }
        this.status = InterviewStatus.IN_PROGRESS;
        this.startedAt = now;
        this.promptVersion = promptVersion;
        this.llmModel = llmModel;
    }

    /** {@code IN_PROGRESS → COMPLETED | ABANDONED | FAILED}. Ending twice is a no-op. */
    public void end(InterviewStatus outcome, Instant now) {
        if (outcome == InterviewStatus.CREATED || outcome == InterviewStatus.IN_PROGRESS) {
            throw new IllegalArgumentException("Not an end state: " + outcome);
        }
        if (status != InterviewStatus.IN_PROGRESS) {
            return;
        }
        this.status = outcome;
        this.endedAt = now.isBefore(startedAt) ? startedAt : now;
    }

    public UUID getId() { return id; }
    public UUID getUserId() { return userId; }
    public InterviewType getType() { return type; }
    public String getTargetRole() { return targetRole; }
    public Seniority getSeniority() { return seniority; }
    public Difficulty getDifficulty() { return difficulty; }
    public String getPersonaKey() { return personaKey; }
    public int getPlannedDurationMinutes() { return plannedDurationSeconds / 60; }
    public InterviewStatus getStatus() { return status; }
    public String getPromptVersion() { return promptVersion; }
    public String getLlmModel() { return llmModel; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getEndedAt() { return endedAt; }
    public Instant getCreatedAt() { return createdAt; }
}
