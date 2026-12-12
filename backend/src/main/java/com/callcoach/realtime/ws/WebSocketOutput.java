package com.callcoach.realtime.ws;

import java.io.IOException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import com.callcoach.realtime.protocol.ServerMessage;
import com.callcoach.realtime.session.SessionOutput;

import tools.jackson.databind.json.JsonMapper;

/**
 * Sends session messages as JSON text frames. The socket is a {@code ConcurrentWebSocketSessionDecorator}, so the
 * actor and the handler can both send safely. A closing socket just drops messages: the session may resume.
 */
final class WebSocketOutput implements SessionOutput {

    private static final Logger log = LoggerFactory.getLogger(WebSocketOutput.class);

    private final WebSocketSession socket;
    private final JsonMapper json;

    WebSocketOutput(WebSocketSession socket, JsonMapper json) {
        this.socket = socket;
        this.json = json;
    }

    @Override
    public void send(ServerMessage message) {
        if (!socket.isOpen()) {
            return;
        }
        try {
            socket.sendMessage(new TextMessage(json.writeValueAsString(message)));
        } catch (IOException | IllegalStateException e) {
            log.debug("ws.send_failed socket={} type={}", socket.getId(), message.type(), e);
        }
    }

    @Override
    public void close(int code, String reason) {
        try {
            socket.close(new CloseStatus(code, reason));
        } catch (IOException e) {
            log.debug("ws.close_failed socket={}", socket.getId(), e);
        }
    }
}
