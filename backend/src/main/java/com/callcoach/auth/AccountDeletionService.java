package com.callcoach.auth;

import java.util.UUID;

import org.springframework.context.ApplicationEventPublisher;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.user.domain.UserRepository;

/**
 * FR-3: deletes the account, everything that references it (later tables use ON DELETE CASCADE), and all of
 * the user's sessions, in one transaction. Sessions have no foreign key to users, so they are deleted by
 * principal name (the user id, see {@link AuthUser#getUsername()}).
 */
@Service
public class AccountDeletionService {

    private final UserRepository users;
    private final JdbcTemplate jdbc;
    private final ApplicationEventPublisher events;

    public AccountDeletionService(UserRepository users, JdbcTemplate jdbc, ApplicationEventPublisher events) {
        this.users = users;
        this.jdbc = jdbc;
        this.events = events;
    }

    @Transactional
    public void deleteAccount(UUID userId) {
        users.deleteById(userId);
        jdbc.update("DELETE FROM spring_session WHERE principal_name = ?", userId.toString());
        events.publishEvent(new AccountDeleted(userId));
    }
}
