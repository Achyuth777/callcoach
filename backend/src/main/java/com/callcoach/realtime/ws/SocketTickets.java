package com.callcoach.realtime.ws;

import java.security.SecureRandom;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.callcoach.auth.SignedOut;

/**
 * One-time sign-in for the live socket. A hosted frontend reaches the REST API through its own origin, so the session
 * cookie belongs to that origin and does not travel to the backend's socket. The page asks for a ticket over REST and
 * puts it in the socket address. A ticket works once, for one interview, for a few seconds. In memory, like the live
 * sessions themselves.
 */
@Component
class SocketTickets {

    static final Duration LIFETIME = Duration.ofSeconds(30);

    record Ticket(UUID userId, UUID interviewId, String httpSessionId, Instant expires) { }

    private final Map<String, Ticket> tickets = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final Clock clock = Clock.systemUTC();

    /** A new ticket, replacing any unused one for the same interview. */
    String issue(UUID userId, UUID interviewId, String httpSessionId) {
        Instant now = clock.instant();
        tickets.values().removeIf(t -> t.expires().isBefore(now) || t.interviewId().equals(interviewId));
        byte[] bytes = new byte[32];
        random.nextBytes(bytes);
        String value = Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
        tickets.put(value, new Ticket(userId, interviewId, httpSessionId, now.plus(LIFETIME)));
        return value;
    }

    /** Uses up the ticket, whether or not it turns out to fit. */
    Optional<Ticket> redeem(String value, UUID interviewId) {
        return Optional.ofNullable(value == null ? null : tickets.remove(value))
                .filter(t -> t.interviewId().equals(interviewId) && t.expires().isAfter(clock.instant()));
    }

    @EventListener
    void on(SignedOut event) {
        tickets.values().removeIf(t -> t.httpSessionId().equals(event.sessionId()));
    }
}
