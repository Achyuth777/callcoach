package com.callcoach.realtime.ws;

import org.springframework.context.annotation.Configuration;
import org.springframework.web.socket.config.annotation.EnableWebSocket;
import org.springframework.web.socket.config.annotation.WebSocketConfigurer;
import org.springframework.web.socket.config.annotation.WebSocketHandlerRegistry;

import com.callcoach.realtime.RealtimeProperties;

/** Registers the live interview socket. Plain WebSocket (no STOMP or SockJS): one socket, one session. */
@Configuration
@EnableWebSocket
class LiveSocketConfig implements WebSocketConfigurer {

    static final String PATH = "/api/v1/interviews/{id}/live";

    private final LiveInterviewHandler handler;
    private final LiveHandshakeInterceptor interceptor;
    private final RealtimeProperties properties;

    LiveSocketConfig(LiveInterviewHandler handler, LiveHandshakeInterceptor interceptor, RealtimeProperties properties) {
        this.handler = handler;
        this.interceptor = interceptor;
        this.properties = properties;
    }

    @Override
    public void registerWebSocketHandlers(WebSocketHandlerRegistry registry) {
        registry.addHandler(handler, PATH)
                .addInterceptors(interceptor)
                .setAllowedOrigins(properties.allowedOrigins().toArray(String[]::new));
    }
}
