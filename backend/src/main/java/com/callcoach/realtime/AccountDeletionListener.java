package com.callcoach.realtime;

import org.springframework.stereotype.Component;
import org.springframework.transaction.event.TransactionalEventListener;

import com.callcoach.auth.AccountDeleted;
import com.callcoach.realtime.session.SessionRegistry;

/** A deleted account's live interview stops at once: nothing more is sent to the LLM. */
@Component
class AccountDeletionListener {

    private final SessionRegistry registry;

    AccountDeletionListener(SessionRegistry registry) {
        this.registry = registry;
    }

    @TransactionalEventListener
    void on(AccountDeleted event) {
        registry.discardAll(event.userId());
    }
}
