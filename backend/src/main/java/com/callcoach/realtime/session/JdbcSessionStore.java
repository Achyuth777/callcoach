package com.callcoach.realtime.session;

import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.evaluation.EvaluationStore;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.realtime.plan.QuestionPlan;
import com.callcoach.usage.LlmBudget;
import com.callcoach.usage.UsageLedger;

import tools.jackson.databind.json.JsonMapper;

/** {@link SessionStore} on PostgreSQL. State changes go through {@link InterviewService}; turns are plain inserts. */
@Component
public class JdbcSessionStore implements SessionStore {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final InterviewService interviews;
    private final UsageLedger ledger;
    private final EvaluationStore evaluations;
    private final LlmBudget budget;
    private final JdbcClient jdbc;

    public JdbcSessionStore(InterviewService interviews, UsageLedger ledger, EvaluationStore evaluations,
                            LlmBudget budget, JdbcClient jdbc) {
        this.interviews = interviews;
        this.ledger = ledger;
        this.evaluations = evaluations;
        this.budget = budget;
        this.jdbc = jdbc;
    }

    @Override
    @Transactional
    public void start(SessionSpec spec, String promptVersion, String llmModel, QuestionPlan plan) {
        interviews.start(spec.userId(), spec.interviewId(), promptVersion, llmModel);
        jdbc.sql("UPDATE interviews SET question_plan = ?::jsonb, last_heartbeat_at = now() WHERE id = ?")
                .params(JSON.writeValueAsString(plan), spec.interviewId())
                .update();
    }

    @Override
    public void saveTurn(UUID interviewId, SessionTurn turn) {
        SpeechTiming timing = turn.timing();
        jdbc.sql("""
                        INSERT INTO interview_turns (interview_id, seq, speaker, text, question_index,
                                                     started_offset_ms, start_delay_ms, duration_ms, long_pauses)
                        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""")
                .params(interviewId, turn.turnId(), turn.speaker().name(), turn.text(), turn.questionIndex(),
                        (int) Math.min(Integer.MAX_VALUE, turn.startedOffsetMillis()),
                        timing == null ? null : timing.startDelayMs(), timing == null ? null : timing.speechMs(),
                        timing == null ? null : timing.longPauses())
                .update();
    }

    @Override
    public void recordLlmUsage(SessionSpec spec, String provider, int requests, long inputTokens, long outputTokens) {
        ledger.recordLlmCall(spec.userId(), spec.interviewId(), provider, requests, inputTokens, outputTokens);
    }

    @Override
    public void llmQuotaUsedUp() {
        budget.markUsedUp();
    }

    @Override
    public void heartbeat(UUID interviewId) {
        jdbc.sql("UPDATE interviews SET last_heartbeat_at = now() WHERE id = ? AND status = 'IN_PROGRESS'")
                .param(interviewId)
                .update();
    }

    @Override
    @Transactional
    public void end(UUID interviewId, InterviewStatus outcome, long activeSeconds) {
        interviews.end(interviewId, outcome);
        jdbc.sql("UPDATE interviews SET active_seconds = ? WHERE id = ?")
                .params((int) Math.min(Integer.MAX_VALUE, activeSeconds), interviewId)
                .update();
        evaluations.enqueue(interviewId);
    }
}
