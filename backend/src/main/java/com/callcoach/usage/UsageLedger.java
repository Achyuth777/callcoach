package com.callcoach.usage;

import java.sql.Timestamp;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;

/**
 * Append-only record of what each user consumed (table {@code usage_events}, V4). The daily interview limit
 * counts {@code INTERVIEW_STARTS} here, not interview rows, so deleting an interview does not free a slot.
 */
@Component
public class UsageLedger {

    static final String CALLCOACH = "CALLCOACH";

    private final JdbcClient jdbc;

    public UsageLedger(JdbcClient jdbc) {
        this.jdbc = jdbc;
    }

    public void recordInterviewStart(UUID userId, UUID interviewId) {
        insert(userId, interviewId, CALLCOACH, "INTERVIEW_STARTS", 1);
    }

    /** One LLM reply: HTTP requests made (retries included) and token counts as reported by the provider. */
    public void recordLlmCall(UUID userId, UUID interviewId, String provider, int requests, long inputTokens,
                              long outputTokens) {
        insert(userId, interviewId, provider, "REQUESTS", requests);
        insert(userId, interviewId, provider, "INPUT_TOKENS", inputTokens);
        insert(userId, interviewId, provider, "OUTPUT_TOKENS", outputTokens);
    }

    public long interviewStartsSince(UUID userId, Instant since) {
        return jdbc.sql("""
                        SELECT coalesce(sum(quantity), 0) FROM usage_events
                        WHERE user_id = ? AND unit = 'INTERVIEW_STARTS' AND created_at >= ?""")
                .param(userId)
                .param(Timestamp.from(since))
                .query(Long.class)
                .single();
    }

    public long requestsSince(String provider, Instant since) {
        return jdbc.sql("""
                        SELECT coalesce(sum(quantity), 0) FROM usage_events
                        WHERE provider = ? AND unit = 'REQUESTS' AND created_at >= ?""")
                .params(provider, Timestamp.from(since))
                .query(Long.class)
                .single();
    }

    public long liveInterviews() {
        return jdbc.sql("SELECT count(*) FROM interviews WHERE status = 'IN_PROGRESS'").query(Long.class).single();
    }

    /** Planned length of all running interviews together. */
    public long liveInterviewMinutes() {
        return jdbc.sql("""
                        SELECT coalesce(sum(planned_duration_seconds), 0) / 60 FROM interviews
                        WHERE status = 'IN_PROGRESS'""")
                .query(Long.class)
                .single();
    }

    /** Per quota day from {@code first} on, newest first. Days without use are missing. */
    public List<DailyTotals> dailyTotals(LocalDate first) {
        return jdbc.sql("""
                        SELECT (created_at AT TIME ZONE :zone)::date AS day,
                               coalesce(sum(quantity) FILTER (WHERE unit = 'INTERVIEW_STARTS'), 0) AS interviews,
                               coalesce(sum(quantity) FILTER (WHERE unit = 'REQUESTS'), 0) AS requests,
                               coalesce(sum(quantity) FILTER (WHERE unit = 'INPUT_TOKENS'), 0) AS input_tokens,
                               coalesce(sum(quantity) FILTER (WHERE unit = 'OUTPUT_TOKENS'), 0) AS output_tokens
                        FROM usage_events WHERE created_at >= :from GROUP BY 1 ORDER BY 1 DESC""")
                .param("zone", QuotaDay.ZONE.getId())
                .param("from", Timestamp.from(first.atStartOfDay(QuotaDay.ZONE).toInstant()))
                .query((rs, row) -> new DailyTotals(rs.getObject("day", LocalDate.class), rs.getLong("interviews"),
                        rs.getLong("requests"), rs.getLong("input_tokens"), rs.getLong("output_tokens")))
                .list();
    }

    private void insert(UUID userId, UUID interviewId, String provider, String unit, long quantity) {
        jdbc.sql("INSERT INTO usage_events (user_id, interview_id, provider, unit, quantity) VALUES (?, ?, ?, ?, ?)")
                .params(userId, interviewId, provider, unit, Math.max(0, quantity))
                .update();
    }
}
