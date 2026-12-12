package com.callcoach.realtime.ws;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.adapter.NativeWebSocketSession;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.handler.ConcurrentWebSocketSessionDecorator;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.callcoach.auth.SignedOut;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;
import com.callcoach.realtime.RealtimeProperties;
import com.callcoach.realtime.protocol.ServerMessage;
import com.callcoach.realtime.session.InterviewSession;
import com.callcoach.realtime.session.ServerBusyException;
import com.callcoach.realtime.session.SessionRegistry;
import com.callcoach.realtime.session.SessionSpec;

import tools.jackson.databind.json.JsonMapper;

/**
 * {@code WSS /api/v1/interviews/{id}/live}: connects one socket to the interview's session. Frames are parsed
 * here and posted to the session's mailbox; the session decides what they mean.
 */
@Component
class LiveInterviewHandler extends TextWebSocketHandler {

    private static final Logger log = LoggerFactory.getLogger(LiveInterviewHandler.class);
    private static final String SESSION = "callcoach.session";
    private static final String OUTPUT = "callcoach.output";
    /** Sends that stall for 10 s, or buffer more than 512 KB, close the socket. */
    private static final int SEND_TIME_LIMIT_MILLIS = 10_000;
    private static final int SEND_BUFFER_BYTES = 512 * 1024;
    /** Code 1013 "try again later": the server filled up between handshake and connect. */
    private static final CloseStatus SERVER_BUSY = new CloseStatus(1013, "server busy");

    private static final CloseStatus SIGNED_OUT = new CloseStatus(4002, "signed out");
    private static final int MAX_FRAME_BYTES = 16 * 1024;

    private final Map<String, WebSocketSession> sockets = new ConcurrentHashMap<>();
    private final SessionRegistry registry;
    private final RealtimeProperties properties;
    private final JsonMapper json;
    private final ClientMessageParser parser;
    /** About 5 messages a second with bursts of 20, per socket (contract §6). */
    private final TokenBucketRateLimiter limiter;

    LiveInterviewHandler(SessionRegistry registry, RealtimeProperties properties, JsonMapper json, Clock clock) {
        this.registry = registry;
        this.properties = properties;
        this.json = json;
        this.parser = new ClientMessageParser(json);
        this.limiter = new TokenBucketRateLimiter(20, Duration.ofSeconds(4), clock);
    }

    @Override
    public void afterConnectionEstablished(WebSocketSession socket) throws Exception {
        SessionSpec spec = (SessionSpec) socket.getAttributes().get(LiveHandshakeInterceptor.SPEC);
        applyLimits(socket);
        WebSocketOutput output = new WebSocketOutput(
                new ConcurrentWebSocketSessionDecorator(socket, SEND_TIME_LIMIT_MILLIS, SEND_BUFFER_BYTES), json);
        InterviewSession session;
        try {
            session = registry.open(spec);
        } catch (ServerBusyException e) {
            socket.close(SERVER_BUSY);
            return;
        }
        sockets.put(socket.getId(), socket);
        socket.getAttributes().put(SESSION, session);
        socket.getAttributes().put(OUTPUT, output);
        session.attach(output);
        log.info("ws.connected interviewId={} socket={}", spec.interviewId(), socket.getId());
    }

    /**
     * Frame size and idle limits (contract §6), set per socket rather than on the container so they need no
     * servlet-container bean. A bigger frame closes the socket with 1009; an idle one is closed by Tomcat.
     */
    private void applyLimits(WebSocketSession socket) {
        socket.setTextMessageSizeLimit(MAX_FRAME_BYTES);
        socket.setBinaryMessageSizeLimit(MAX_FRAME_BYTES);
        if (socket instanceof NativeWebSocketSession nativeSocket) {
            jakarta.websocket.Session container = nativeSocket.getNativeSession(jakarta.websocket.Session.class);
            if (container != null) {
                container.setMaxIdleTimeout(properties.idleTimeout().toMillis());
            }
        }
    }

    @Override
    protected void handleTextMessage(WebSocketSession socket, TextMessage message) {
        InterviewSession session = (InterviewSession) socket.getAttributes().get(SESSION);
        WebSocketOutput output = (WebSocketOutput) socket.getAttributes().get(OUTPUT);
        if (session == null || output == null) {
            return;
        }
        if (!limiter.tryAcquire(socket.getId()).allowed()) {
            output.send(new ServerMessage.Error("RATE_LIMITED", true, "Too many messages; slow down."));
            return;
        }
        ClientMessage parsed = parser.parse(message.getPayload());
        if (parsed instanceof ClientMessage.Event event) {
            session.receive(event.event());
        } else if (parsed instanceof ClientMessage.Ping) {
            session.ping();
        } else if (parsed instanceof ClientMessage.Invalid invalid) {
            output.send(new ServerMessage.Error("PROTOCOL", false, invalid.reason()));
        }
    }

    /**
     * Signing out also closes the sockets opened by that sign-in (other devices stay connected). The interview can
     * still be resumed within the resume window, after signing in again.
     */
    @EventListener
    void on(SignedOut event) {
        for (WebSocketSession socket : sockets.values()) {
            if (event.sessionId().equals(socket.getAttributes().get(LiveHandshakeInterceptor.HTTP_SESSION))) {
                try {
                    socket.close(SIGNED_OUT);
                } catch (IOException e) {
                    log.debug("ws.close_failed socket={}", socket.getId(), e);
                }
            }
        }
    }

    @Override
    public void afterConnectionClosed(WebSocketSession socket, CloseStatus status) {
        sockets.remove(socket.getId());
        InterviewSession session = (InterviewSession) socket.getAttributes().get(SESSION);
        WebSocketOutput output = (WebSocketOutput) socket.getAttributes().get(OUTPUT);
        if (session != null && output != null) {
            session.detach(output);
        }
        log.info("ws.closed interviewId={} socket={} code={}", session == null ? "none" : session.interviewId(),
                socket.getId(), status.getCode());
    }

    @Override
    public void handleTransportError(WebSocketSession socket, Throwable exception) throws Exception {
        log.debug("ws.transport_error socket={}", socket.getId(), exception);
        if (socket.isOpen()) {
            socket.close(CloseStatus.SERVER_ERROR);
        }
    }
}
