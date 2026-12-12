package com.callcoach.realtime.ws;

import com.callcoach.realtime.session.SessionEvent.ClientEvent;

/** One parsed client frame. */
sealed interface ClientMessage {

    record Event(ClientEvent event) implements ClientMessage {
    }

    record Ping() implements ClientMessage {
    }

    /** Not a valid protocol message; {@code reason} is safe to send back. */
    record Invalid(String reason) implements ClientMessage {
    }
}
