package com.callcoach.realtime;

import java.time.Duration;
import java.util.List;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.validation.annotation.Validated;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

/**
 * Live session limits (contracts/realtime-protocol.md §6).
 *
 * @param allowedOrigins     browser origins allowed to open the socket (cross-site WebSocket hijacking guard)
 * @param maxSessions        live sessions this server holds at once; also bounds concurrent LLM use
 * @param actorThreads       threads shared by all session mailboxes
 * @param idleTimeout        a socket with no message for this long is closed (the browser pings every 15 s)
 * @param heartbeatPeriod    how often a live session writes {@code last_heartbeat_at}
 * @param abandonAfter       an IN_PROGRESS interview with no heartbeat for this long, and no live session, is
 *                           marked ABANDONED by the sweeper (for example after a server restart)
 */
@Validated
@ConfigurationProperties("callcoach.realtime")
public record RealtimeProperties(
        @NotEmpty List<String> allowedOrigins,
        @Min(1) int maxSessions,
        @Min(1) int actorThreads,
        @NotNull Duration resumeWindow,
        @NotNull Duration pauseLimit,
        @NotNull Duration softWrapUpBefore,
        @NotNull Duration hardStopAfter,
        @NotNull Duration timerPeriod,
        @NotNull Duration idleTimeout,
        @NotNull Duration heartbeatPeriod,
        @NotNull Duration abandonAfter) {

    public RealtimeProperties {
        allowedOrigins = List.copyOf(allowedOrigins);
    }
}
