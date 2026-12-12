package com.callcoach.realtime.session;

import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

import org.springframework.stereotype.Component;

import com.callcoach.realtime.RealtimeProperties;

/**
 * Live sessions on this server, one per interview (ARCHITECTURE §3.1). Caps how many are live at once, which also
 * caps LLM use. A session removes itself when it ends.
 */
@Component
public class SessionRegistry {

    /** Unstarted rooms count too, so one user cannot take every place by opening many. */
    static final int MAX_PER_USER = 5;

    private final ConcurrentMap<UUID, InterviewSession> sessions = new ConcurrentHashMap<>();
    private final InterviewSessionFactory factory;
    private final int maxSessions;

    public SessionRegistry(InterviewSessionFactory factory, RealtimeProperties properties) {
        this.factory = factory;
        this.maxSessions = properties.maxSessions();
    }

    public Optional<InterviewSession> find(UUID interviewId) {
        return Optional.ofNullable(sessions.get(interviewId)).filter(s -> !s.isEnded());
    }

    /**
     * The interview's live session, created if there is none. Resuming an existing session is always allowed.
     *
     * @throws ServerBusyException when a new session would exceed the server's or the user's limit
     */
    public InterviewSession open(SessionSpec spec) {
        InterviewSession existing = sessions.get(spec.interviewId());
        if (existing != null && !existing.isEnded()) {
            return existing;
        }
        synchronized (this) {
            existing = sessions.get(spec.interviewId());
            if (existing != null && !existing.isEnded()) {
                return existing;
            }
            if (existing != null) {
                sessions.remove(spec.interviewId(), existing);
            }
            if (!hasRoomFor(spec.userId())) {
                throw new ServerBusyException();
            }
            InterviewSession created = factory.create(spec, this::remove);
            sessions.put(spec.interviewId(), created);
            return created;
        }
    }

    /** Whether {@link #open} would succeed now: the interview already has a session, or there is room. */
    public boolean canOpen(UUID userId, UUID interviewId) {
        return find(interviewId).isPresent() || hasRoomFor(userId);
    }

    private boolean hasRoomFor(UUID userId) {
        return sessions.size() < maxSessions
                && sessions.values().stream().filter(s -> s.userId().equals(userId)).count() < MAX_PER_USER;
    }

    /** Stops all sessions of a deleted account without saving anything. */
    public void discardAll(UUID userId) {
        sessions.values().stream().filter(s -> s.userId().equals(userId)).forEach(InterviewSession::discard);
    }

    /** Interviews with a live session on this server (the sweeper skips them). */
    public Set<UUID> liveInterviewIds() {
        return Set.copyOf(sessions.keySet());
    }

    public int size() {
        return sessions.size();
    }

    void remove(InterviewSession session) {
        sessions.remove(session.interviewId(), session);
    }
}
