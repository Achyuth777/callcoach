package com.callcoach.realtime.session;

/** Live session states (contracts/realtime-protocol.md §3). */
public enum SessionState {
    READY,
    THINKING,
    INTERVIEWER_SPEAKING,
    LISTENING,
    PAUSED,
    ENDED
}
