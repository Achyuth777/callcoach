package com.callcoach.realtime.session;

import com.callcoach.realtime.protocol.ServerMessage;

/** Where a session sends its messages: the WebSocket in production, a recorder in tests. */
public interface SessionOutput {

    int CLOSE_NORMAL = 1000;
    /** A newer connection took over this interview. */
    int CLOSE_REPLACED = 4001;

    void send(ServerMessage message);

    void close(int code, String reason);
}
