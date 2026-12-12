package com.callcoach.realtime.session;

import java.util.UUID;

import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.realtime.plan.QuestionPlan;

/** What a live session saves. Called from the session's actor thread; each call is its own transaction. */
public interface SessionStore {

    /**
     * Marks the interview IN_PROGRESS, records the start in the usage ledger and saves the plan.
     *
     * @throws com.callcoach.interview.domain.DailyLimitReachedException     no interviews left today
     * @throws com.callcoach.usage.LlmBudgetExhaustedException               today's shared LLM quota has no room
     * @throws com.callcoach.interview.domain.AnotherInterviewLiveException   another interview is live
     * @throws com.callcoach.interview.domain.InterviewNotStartableException  already started
     * @throws com.callcoach.interview.domain.ConsentRequiredException        consent is out of date
     */
    void start(SessionSpec spec, String promptVersion, String llmModel, QuestionPlan plan);

    void saveTurn(UUID interviewId, SessionTurn turn);

    void recordLlmUsage(SessionSpec spec, String provider, int requests, long inputTokens, long outputTokens);

    /** The provider refused a reply because its daily quota is used up: no new interviews until it resets. */
    void llmQuotaUsedUp();

    void end(UUID interviewId, InterviewStatus outcome, long activeSeconds);

    /** The session is alive: the sweeper leaves this interview alone. */
    void heartbeat(UUID interviewId);
}
