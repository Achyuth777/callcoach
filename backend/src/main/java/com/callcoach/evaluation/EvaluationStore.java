package com.callcoach.evaluation;

import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.evaluation.delivery.DeliveryEstimator;
import com.callcoach.evaluation.delivery.SpokenAnswer;
import com.callcoach.evaluation.domain.EvaluationReport;
import com.callcoach.evaluation.domain.EvaluationReport.CriterionScore;
import com.callcoach.evaluation.domain.EvaluationReport.Evidence;
import com.callcoach.evaluation.domain.EvaluationReport.QuestionReview;
import com.callcoach.evaluation.domain.EvaluationResult.Completed;
import com.callcoach.usage.UsageLedger;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.json.JsonMapper;

/**
 * Evaluations in PostgreSQL (migration V5): the job queue and the finished reports. Every result is saved only if the
 * worker still holds the attempt. LLM usage is recorded either way, because it was spent.
 */
@Component
public class EvaluationStore {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final JdbcClient jdbc;
    private final UsageLedger ledger;

    public EvaluationStore(JdbcClient jdbc, UsageLedger ledger) {
        this.jdbc = jdbc;
        this.ledger = ledger;
    }

    /** Queues the evaluation of an interview; call it in the transaction that ends it. Repeats are no-ops. */
    @Transactional
    public void enqueue(UUID interviewId) {
        jdbc.sql("""
                        INSERT INTO evaluations (interview_id, user_id, interview_type)
                        SELECT id, user_id, type FROM interviews WHERE id = ?
                        ON CONFLICT (interview_id) DO NOTHING""")
                .param(interviewId)
                .update();
    }

    /** Takes the longest-waiting due evaluation, or one whose worker disappeared (crash or restart). */
    @Transactional
    public Optional<EvaluationJob> claimNext(Duration lease, int maxAttempts) {
        jdbc.sql("""
                        UPDATE evaluations SET status = 'FAILED', lease_expires_at = NULL, error_code = 'WORKER_LOST'
                        WHERE status = 'RUNNING' AND lease_expires_at < now() AND attempts >= ?""")
                .param(maxAttempts)
                .update();
        return jdbc.sql("""
                        UPDATE evaluations
                        SET status = 'RUNNING', attempts = attempts + 1,
                            lease_expires_at = now() + make_interval(secs => ?)
                        WHERE id = (SELECT id FROM evaluations
                                    WHERE (status = 'PENDING' AND next_attempt_at <= now())
                                       OR (status = 'RUNNING' AND lease_expires_at < now())
                                    ORDER BY next_attempt_at LIMIT 1 FOR UPDATE SKIP LOCKED)
                        RETURNING id, interview_id, user_id, attempts""")
                .param(lease.toSeconds())
                .query((rs, row) -> new EvaluationJob(rs.getObject("id", UUID.class),
                        rs.getObject("interview_id", UUID.class), rs.getObject("user_id", UUID.class),
                        rs.getInt("attempts")))
                .optional();
    }

    @Transactional
    public boolean complete(EvaluationJob job, Completed result, String provider) {
        EvaluationReport report = result.report();
        boolean saved = jdbc.sql("""
                        UPDATE evaluations
                        SET status = 'COMPLETED', lease_expires_at = NULL, error_code = NULL, completed_at = now(),
                            rubric_version = ?, prompt_version = ?, llm_model = ?, overall_score = ?, summary = ?,
                            strengths = ?::jsonb, improvements = ?::jsonb, questions = ?::jsonb
                        WHERE id = ? AND status = 'RUNNING' AND attempts = ?""")
                .params(result.rubricVersion(), result.promptVersion(), result.model(), result.overallScore(),
                        report.summary(), json(report.strengths()), json(report.improvements()),
                        json(report.questions()), job.id(), job.attempt())
                .update() == 1;
        if (saved) {
            for (CriterionScore criterion : report.criteria()) {
                jdbc.sql("""
                                INSERT INTO evaluation_criteria (evaluation_id, criterion_key, score, evidence, feedback)
                                VALUES (?, ?, ?, ?::jsonb, ?)""")
                        .params(job.id(), criterion.key(), criterion.score(), json(criterion.evidence()),
                                criterion.feedback())
                        .update();
            }
        }
        recordUsage(job, saved, provider, result.usage());
        return saved;
    }

    @Transactional
    public boolean notEnough(EvaluationJob job) {
        return jdbc.sql("""
                        UPDATE evaluations
                        SET status = 'NOT_ENOUGH_TO_EVALUATE', lease_expires_at = NULL, error_code = NULL,
                            completed_at = now()
                        WHERE id = ? AND status = 'RUNNING' AND attempts = ?""")
                .params(job.id(), job.attempt())
                .update() == 1;
    }

    /** @param retryIn when to try again, or null to give up (FAILED) */
    @Transactional
    public boolean failed(EvaluationJob job, String errorCode, Duration retryIn, String provider,
                          EvaluatorUsage usage) {
        boolean saved = jdbc.sql("""
                        UPDATE evaluations
                        SET status = ?, lease_expires_at = NULL, error_code = ?,
                            next_attempt_at = now() + make_interval(secs => ?)
                        WHERE id = ? AND status = 'RUNNING' AND attempts = ?""")
                .params(retryIn == null ? "FAILED" : "PENDING", errorCode, retryIn == null ? 0 : retryIn.toSeconds(),
                        job.id(), job.attempt())
                .update() == 1;
        recordUsage(job, saved, provider, usage);
        return saved;
    }

    /** Back to the queue until the LLM's daily quota resets. The attempt does not count. */
    @Transactional
    public boolean postpone(EvaluationJob job, Instant until, String provider, EvaluatorUsage usage) {
        boolean saved = jdbc.sql("""
                        UPDATE evaluations
                        SET status = 'PENDING', lease_expires_at = NULL, error_code = ?, attempts = attempts - 1,
                            next_attempt_at = ?
                        WHERE id = ? AND status = 'RUNNING' AND attempts = ?""")
                .params(LlmFailure.DAILY_QUOTA, Timestamp.from(until), job.id(), job.attempt())
                .update() == 1;
        recordUsage(job, saved, provider, usage);
        return saved;
    }

    /** {@code FAILED → PENDING} with fresh attempts. False if it has not failed. */
    @Transactional
    public boolean retry(UUID interviewId) {
        return jdbc.sql("""
                        UPDATE evaluations SET status = 'PENDING', attempts = 0, next_attempt_at = now(), error_code = NULL
                        WHERE interview_id = ? AND status = 'FAILED'""")
                .param(interviewId)
                .update() == 1;
    }

    /** The caller has checked that the interview belongs to the user. */
    @Transactional(readOnly = true)
    public Optional<StoredEvaluation> find(UUID interviewId) {
        return jdbc.sql("SELECT * FROM evaluations WHERE interview_id = ?")
                .param(interviewId)
                .query((rs, row) -> read(rs))
                .optional();
    }

    private StoredEvaluation read(ResultSet rs) throws SQLException {
        EvaluationStatus status = EvaluationStatus.valueOf(rs.getString("status"));
        if (status != EvaluationStatus.COMPLETED) {
            boolean waiting = status == EvaluationStatus.PENDING
                    && LlmFailure.DAILY_QUOTA.equals(rs.getString("error_code"));
            return new StoredEvaluation(status, null, null, null, null,
                    waiting ? rs.getTimestamp("next_attempt_at").toInstant() : null);
        }
        EvaluationReport report = new EvaluationReport(rs.getString("summary"),
                list(rs.getString("strengths"), new TypeReference<List<String>>() { }),
                list(rs.getString("improvements"), new TypeReference<List<String>>() { }),
                criteria(rs.getObject("id", UUID.class)),
                list(rs.getString("questions"), new TypeReference<List<QuestionReview>>() { }));
        return new StoredEvaluation(status, report, rs.getBigDecimal("overall_score"),
                rs.getString("rubric_version"),
                DeliveryEstimator.estimate(spokenAnswers(rs.getObject("interview_id", UUID.class))).orElse(null), null);
    }

    private List<SpokenAnswer> spokenAnswers(UUID interviewId) {
        return jdbc.sql("""
                        SELECT text, start_delay_ms, duration_ms, long_pauses FROM interview_turns
                        WHERE interview_id = ? AND speaker = 'CANDIDATE'
                          AND start_delay_ms IS NOT NULL AND duration_ms IS NOT NULL
                        ORDER BY seq""")
                .param(interviewId)
                .query((rs, row) -> new SpokenAnswer(rs.getString("text"), rs.getInt("start_delay_ms"),
                        rs.getInt("duration_ms"), rs.getObject("long_pauses", Integer.class)))
                .list();
    }

    private List<CriterionScore> criteria(UUID evaluationId) {
        return jdbc.sql("""
                        SELECT criterion_key, score, evidence, feedback
                        FROM evaluation_criteria WHERE evaluation_id = ? ORDER BY criterion_key""")
                .param(evaluationId)
                .query((rs, row) -> new CriterionScore(rs.getString("criterion_key"), rs.getInt("score"),
                        list(rs.getString("evidence"), new TypeReference<List<Evidence>>() { }),
                        rs.getString("feedback")))
                .list();
    }

    /**
     * A saved result means this transaction holds the evaluation row, so the interview and user still exist.
     * Otherwise they may have been deleted meanwhile, and the usage is recorded without them.
     */
    private void recordUsage(EvaluationJob job, boolean rowHeld, String provider, EvaluatorUsage usage) {
        if (usage.requests() > 0) {
            ledger.recordLlmCall(rowHeld ? job.userId() : null, rowHeld ? job.interviewId() : null, provider,
                    usage.requests(), usage.inputTokens(), usage.outputTokens());
        }
    }

    private static String json(Object value) {
        return JSON.writeValueAsString(value);
    }

    private static <T> List<T> list(String json, TypeReference<List<T>> type) {
        return JSON.readValue(json, type);
    }
}
