package com.callcoach.realtime.session;

/** The live-session limit is reached; the handshake answers 503 {@code SERVER_BUSY}. */
public class ServerBusyException extends RuntimeException {

    public ServerBusyException() {
        super("Too many live interviews right now");
    }
}
