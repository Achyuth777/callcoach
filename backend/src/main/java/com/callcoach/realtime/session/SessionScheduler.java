package com.callcoach.realtime.session;

import java.time.Duration;

import com.callcoach.ai.llm.Cancellable;

/** Timers and a monotonic clock for sessions. Tasks run on a timer thread and must only post to a mailbox. */
public interface SessionScheduler {

    Cancellable schedule(Duration delay, Runnable task);

    Cancellable scheduleAtFixedRate(Duration period, Runnable task);

    /** Monotonic milliseconds (not wall-clock time). */
    long nowMillis();
}
