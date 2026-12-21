package com.callcoach.interview.domain;

import com.callcoach.user.domain.GuestRestrictionException;
import java.time.Instant;
import java.math.BigDecimal;
import java.time.Clock;
import java.time.Duration;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.interview.persona.PersonaCatalog;
import com.callcoach.user.domain.User;
import com.callcoach.user.domain.UserNotFoundException;
import com.callcoach.user.domain.UserRepository;
import com.callcoach.usage.LlmBudget;
import com.callcoach.usage.UsageLedger;
import com.callcoach.user.domain.UserService;

/** Creating, listing and deleting a user's interviews. Every method is scoped to the calling user. */
@Service
public class InterviewService {

    /** Far above normal use: stops a script from filling the database with interviews that never start. */
    private static final int MAX_CREATED_PER_HOUR = 30;
    private static final Sort NEWEST_FIRST = Sort.by(Sort.Order.desc("createdAt"), Sort.Order.desc("id"));

    private final InterviewRepository interviews;
    private final UserRepository users;
    private static final int GUEST_MINUTES = 10;
    private static final Duration GUEST_WINDOW = Duration.ofHours(2);

    private final UserService userService;
    private final PersonaCatalog personas;
    private final DailyInterviewQuota quota;
    private final UsageLedger ledger;
    private final LlmBudget budget;
    private final JdbcClient jdbc;
    private final Clock clock;
    private final TokenBucketRateLimiter createLimiter;

    public InterviewService(InterviewRepository interviews, UserRepository users, UserService userService,
                            PersonaCatalog personas, DailyInterviewQuota quota, UsageLedger ledger, LlmBudget budget,
                            JdbcClient jdbc, Clock clock) {
        this.interviews = interviews;
        this.users = users;
        this.userService = userService;
        this.personas = personas;
        this.quota = quota;
        this.ledger = ledger;
        this.budget = budget;
        this.jdbc = jdbc;
        this.clock = clock;
        this.createLimiter = new TokenBucketRateLimiter(MAX_CREATED_PER_HOUR, Duration.ofHours(1), clock);
    }

    /**
     * Locks the user row first (ARCHITECTURE §6), so the consent and quota checks and the insert happen
     * atomically even when the same user sends two requests at once.
     */
    @Transactional
    public Interview create(UUID userId, InterviewSpec spec) {
        if (personas.find(spec.personaKey()).isEmpty()) {
            throw new UnknownPersonaException();
        }
        User user = users.findByIdForUpdate(userId).orElseThrow(UserNotFoundException::new);
        if (userService.emailVerificationRequired(user)) {
            throw new EmailNotVerifiedException();
        }
        if (userService.consentRequired(user)) {
            throw new ConsentRequiredException();
        }
        if (user.isGuest()) {
            checkGuestMayCreate(user, spec);
        }
        quota.checkAvailable(userId, user.getDailyInterviewLimit());
        TokenBucketRateLimiter.Decision decision = createLimiter.tryAcquire(userId.toString());
        if (!decision.allowed()) {
            throw new RateLimitExceededException(decision.retryAfterSeconds());
        }
        return interviews.save(new Interview(userId, spec, clock.instant()));
    }

    private void checkGuestMayCreate(User user, InterviewSpec spec) {
        if (spec.durationMinutes() != GUEST_MINUTES) {
            throw new GuestRestrictionException("Demo interviews are " + GUEST_MINUTES + " minutes long.");
        }
        if (user.getCreatedAt().plus(GUEST_WINDOW).isBefore(clock.instant())) {
            throw new GuestRestrictionException("This demo has expired. Create an account to keep practising.");
        }
        if (interviews.countByUserIdAndCreatedAtGreaterThanEqual(user.getId(), Instant.EPOCH) > 0) {
            throw new GuestRestrictionException("The demo includes one interview. Create an account to practise more.");
        }
    }

    /**
     * {@code CREATED → IN_PROGRESS} when the live session starts (ARCHITECTURE §3.3). This is where an interview
     * counts against the daily limit; the start is written to the usage ledger in the same transaction.
     * At most one interview per user can be live (unique index {@code one_live_interview_per_user}).
     */
    @Transactional
    public Interview start(UUID userId, UUID interviewId, String promptVersion, String llmModel) {
        User user = users.findByIdForUpdate(userId).orElseThrow(UserNotFoundException::new);
        if (userService.emailVerificationRequired(user)) {
            throw new EmailNotVerifiedException();
        }
        if (userService.consentRequired(user)) {
            throw new ConsentRequiredException();
        }
        // Once ever: the daily limit alone would allow another one after midnight.
        if (user.isGuest() && ledger.interviewStartsSince(userId, Instant.EPOCH) > 0) {
            throw new GuestRestrictionException("The demo includes one interview. Create an account to practise more.");
        }
        Interview interview = interviews.findOwnedForUpdate(interviewId, userId)
                .orElseThrow(InterviewNotFoundException::new);
        quota.checkAvailable(userId, user.getDailyInterviewLimit());
        budget.checkRoomFor(interview.getPlannedDurationMinutes());
        interview.start(clock.instant(), promptVersion, llmModel);
        try {
            interviews.saveAndFlush(interview);
        } catch (DataIntegrityViolationException anotherInterviewIsLive) {
            throw new AnotherInterviewLiveException();
        }
        ledger.recordInterviewStart(userId, interviewId);
        return interview;
    }

    /** Ends a live interview (called by the live session; no ownership check needed there). */
    @Transactional
    public void end(UUID interviewId, InterviewStatus outcome) {
        interviews.findById(interviewId).ifPresent(interview -> interview.end(outcome, clock.instant()));
    }

    @Transactional(readOnly = true)
    public Page<Interview> list(UUID userId, InterviewType type, int page, int size) {
        PageRequest request = PageRequest.of(page, size, NEWEST_FIRST);
        return type == null
                ? interviews.findByUserId(userId, request)
                : interviews.findByUserIdAndType(userId, type, request);
    }

    /** Overall scores of the given interviews; those without a finished report are missing from the map. */
    @Transactional(readOnly = true)
    public Map<UUID, BigDecimal> overallScores(List<Interview> scored) {
        Map<UUID, BigDecimal> scores = new HashMap<>();
        if (!scored.isEmpty()) {
            jdbc.sql("""
                            SELECT interview_id, overall_score FROM evaluations
                            WHERE interview_id IN (:ids) AND status = 'COMPLETED'""")
                    .param("ids", scored.stream().map(Interview::getId).toList())
                    .query(rs -> {
                        scores.put(rs.getObject("interview_id", UUID.class), rs.getBigDecimal("overall_score"));
                    });
        }
        return scores;
    }

    @Transactional(readOnly = true)
    public Interview get(UUID userId, UUID interviewId) {
        return interviews.findByIdAndUserId(interviewId, userId).orElseThrow(InterviewNotFoundException::new);
    }

    @Transactional(readOnly = true)
    public List<TranscriptTurn> transcript(UUID userId, UUID interviewId) {
        get(userId, interviewId);
        return jdbc.sql("""
                        SELECT seq, speaker, text, started_offset_ms
                        FROM interview_turns WHERE interview_id = ? ORDER BY seq""")
                .param(interviewId)
                .query((rs, row) -> new TranscriptTurn(rs.getInt("seq"), rs.getString("speaker"),
                        rs.getString("text"), rs.getObject("started_offset_ms", Integer.class)))
                .list();
    }

    /** Deletes the interview and, by cascade, its transcript (and later its evaluation). */
    @Transactional
    public void delete(UUID userId, UUID interviewId) {
        Interview interview = interviews.findOwnedForUpdate(interviewId, userId)
                .orElseThrow(InterviewNotFoundException::new);
        if (interview.getStatus() == InterviewStatus.IN_PROGRESS) {
            throw new InterviewInProgressException();
        }
        interviews.delete(interview);
    }

    /** Whether today's shared LLM quota still has room for an interview of any length. */
    @Transactional(readOnly = true)
    public boolean llmQuotaAvailable() {
        return budget.hasRoomFor(Collections.min(InterviewSpec.ALLOWED_DURATIONS_MINUTES));
    }

    @Transactional(readOnly = true)
    public DailyUsage usage(UUID userId) {
        User user = users.findById(userId).orElseThrow(UserNotFoundException::new);
        return quota.usage(userId, user.getDailyInterviewLimit());
    }
}
