package com.callcoach.realtime.session;

import java.util.function.LongSupplier;

/** Interview time that runs only while the interview is started and not paused. Actor-confined. */
final class ActiveClock {

    private final LongSupplier nowMillis;
    private long accumulated;
    private long runningSince = -1;
    private boolean started;

    ActiveClock(LongSupplier nowMillis) {
        this.nowMillis = nowMillis;
    }

    void start() {
        started = true;
        runningSince = nowMillis.getAsLong();
    }

    void pause() {
        if (runningSince >= 0) {
            accumulated += nowMillis.getAsLong() - runningSince;
            runningSince = -1;
        }
    }

    void resume() {
        if (started && runningSince < 0) {
            runningSince = nowMillis.getAsLong();
        }
    }

    long activeMillis() {
        return accumulated + (runningSince < 0 ? 0 : nowMillis.getAsLong() - runningSince);
    }

    long activeSeconds() {
        return activeMillis() / 1_000;
    }
}
