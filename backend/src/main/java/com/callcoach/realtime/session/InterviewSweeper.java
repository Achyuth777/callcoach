package com.callcoach.realtime.session;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.evaluation.EvaluationStore;
import com.callcoach.realtime.RealtimeProperties;

/**
 * Marks IN_PROGRESS interviews ABANDONED when nothing keeps them alive: no live session on this server and no
 * heartbeat for {@code abandon-after}, for example after a crash or restart. Without this, the user could never
 * start another interview (one live interview per user). What was said so far is still evaluated.
 */
@Component
public class InterviewSweeper {

    private static final Logger log = LoggerFactory.getLogger(InterviewSweeper.class);

    private final JdbcClient jdbc;
    private final SessionRegistry registry;
    private final RealtimeProperties properties;
    private final EvaluationStore evaluations;

    public InterviewSweeper(JdbcClient jdbc, SessionRegistry registry, RealtimeProperties properties,
                            EvaluationStore evaluations) {
        this.jdbc = jdbc;
        this.registry = registry;
        this.properties = properties;
        this.evaluations = evaluations;
    }

    @Scheduled(initialDelay = 60_000, fixedDelay = 60_000)
    @Transactional
    public int sweep() {
        String[] live = registry.liveInterviewIds().stream().map(UUID::toString).toArray(String[]::new);
        List<UUID> abandoned = jdbc.sql("""
                        UPDATE interviews
                        SET status = 'ABANDONED', ended_at = greatest(now(), started_at)
                        WHERE status = 'IN_PROGRESS'
                          AND coalesce(last_heartbeat_at, started_at) < now() - make_interval(secs => ?)
                          AND id <> ALL (?::uuid[])
                        RETURNING id""")
                .params(properties.abandonAfter().toSeconds(), live)
                .query(UUID.class)
                .list();
        abandoned.forEach(evaluations::enqueue);
        if (!abandoned.isEmpty()) {
            log.info("sweeper.abandoned count={} interviewIds={}", abandoned.size(), abandoned);
        }
        return abandoned.size();
    }
}
