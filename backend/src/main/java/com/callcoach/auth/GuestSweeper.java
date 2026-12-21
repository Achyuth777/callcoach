package com.callcoach.auth;

import java.util.List;
import java.util.UUID;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * Deletes demo accounts after a day, with their sessions. Interviews and feedback go with them (ON DELETE CASCADE);
 * the AI usage ledger stays, without the user (ON DELETE SET NULL).
 */
@Component
public class GuestSweeper {

    private static final Logger log = LoggerFactory.getLogger(GuestSweeper.class);

    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;

    public GuestSweeper(JdbcTemplate jdbc, ApplicationEventPublisher events) {
        this.jdbc = jdbc;
        this.events = events;
    }

    @Scheduled(initialDelay = 90_000, fixedDelay = 3_600_000)
    @Transactional
    public int sweep() {
        List<UUID> expired = jdbc.query(
                "SELECT id FROM users WHERE is_guest AND created_at < now() - interval '24 hours'",
                (row, n) -> row.getObject(1, UUID.class));
        for (UUID id : expired) {
            jdbc.update("DELETE FROM spring_session WHERE principal_name = ?", id.toString());
            jdbc.update("DELETE FROM users WHERE id = ?", id);
            events.publishEvent(new AccountDeleted(id)); // stops anything still live
        }
        if (!expired.isEmpty()) {
            log.info("sweeper.guests_deleted count={}", expired.size());
        }
        return expired.size();
    }
}
