package com.callcoach.realtime.ws;

import java.util.Map;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.http.HttpStatus;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import com.callcoach.auth.AuthUser;
import com.callcoach.interview.domain.Interview;
import com.callcoach.interview.domain.InterviewNotFoundException;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.interview.persona.Persona;
import com.callcoach.interview.persona.PersonaCatalog;
import com.callcoach.realtime.session.SessionRegistry;
import com.callcoach.realtime.session.SessionSpec;

import jakarta.servlet.http.HttpSession;

/**
 * Handshake checks (contracts/realtime-protocol.md §1). The allowed-origins check runs first. Here: the caller must
 * be signed in (session cookie or one-time ticket), the interview must be the caller's (404 otherwise, like REST),
 * startable or resumable (409), and the server must have room for a new session (503).
 */
@Component
class LiveHandshakeInterceptor implements HandshakeInterceptor {

    static final String SPEC = "callcoach.sessionSpec";
    /** The id of the HTTP session that opened the socket. */
    static final String HTTP_SESSION = "callcoach.httpSession";
    private static final Pattern PATH = Pattern.compile("^/api/v1/interviews/([0-9a-fA-F-]{36})/live$");

    private final InterviewService interviews;
    private final PersonaCatalog personas;
    private final SessionRegistry registry;
    private final SocketTickets tickets;

    LiveHandshakeInterceptor(InterviewService interviews, PersonaCatalog personas, SessionRegistry registry,
                             SocketTickets tickets) {
        this.tickets = tickets;
        this.interviews = interviews;
        this.personas = personas;
        this.registry = registry;
    }

    @Override
    public boolean beforeHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
                                   Map<String, Object> attributes) {
        UUID interviewId = interviewId(request);
        // A cookie session when the socket is on the page's own origin, else a one-time ticket.
        UUID userId = null;
        String httpSessionId = null;
        if (request.getPrincipal() instanceof Authentication auth && auth.getPrincipal() instanceof AuthUser user) {
            userId = user.id();
            if (request instanceof ServletServerHttpRequest servlet) {
                HttpSession session = servlet.getServletRequest().getSession(false);
                httpSessionId = session == null ? null : session.getId();
            }
        } else if (interviewId != null && request instanceof ServletServerHttpRequest servlet) {
            SocketTickets.Ticket ticket =
                    tickets.redeem(servlet.getServletRequest().getParameter("ticket"), interviewId).orElse(null);
            if (ticket != null) {
                userId = ticket.userId();
                httpSessionId = ticket.httpSessionId();
            }
        }
        if (userId == null) {
            return refuse(response, HttpStatus.UNAUTHORIZED);
        }
        if (interviewId == null) {
            return refuse(response, HttpStatus.NOT_FOUND);
        }
        Interview interview;
        try {
            interview = interviews.get(userId, interviewId);
        } catch (InterviewNotFoundException e) {
            return refuse(response, HttpStatus.NOT_FOUND);
        }
        boolean startable = interview.getStatus() == InterviewStatus.CREATED;
        boolean resumable = interview.getStatus() == InterviewStatus.IN_PROGRESS
                && registry.find(interviewId).isPresent();
        Persona persona = personas.find(interview.getPersonaKey()).orElse(null);
        if (!(startable || resumable) || persona == null) {
            return refuse(response, HttpStatus.CONFLICT);
        }
        if (!registry.canOpen(userId, interviewId)) {
            return refuse(response, HttpStatus.SERVICE_UNAVAILABLE);
        }
        attributes.put(SPEC, new SessionSpec(interviewId, userId, interview.getType(), interview.getTargetRole(),
                interview.getSeniority(), interview.getDifficulty(), interview.getPlannedDurationMinutes(), persona));
        if (httpSessionId != null) {
            attributes.put(HTTP_SESSION, httpSessionId);
        }
        return true;
    }

    @Override
    public void afterHandshake(ServerHttpRequest request, ServerHttpResponse response, WebSocketHandler handler,
                               Exception exception) {
        // nothing to do
    }

    private static UUID interviewId(ServerHttpRequest request) {
        Matcher m = PATH.matcher(request.getURI().getPath());
        if (!m.matches()) {
            return null;
        }
        try {
            return UUID.fromString(m.group(1));
        } catch (IllegalArgumentException e) {
            return null;
        }
    }

    private static boolean refuse(ServerHttpResponse response, HttpStatus status) {
        response.setStatusCode(status);
        return false;
    }
}
