package com.callcoach.realtime.session;

import java.time.Duration;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.TimeUnit;

import com.callcoach.ai.llm.Cancellable;

/** {@link SessionScheduler} on a {@link ScheduledExecutorService}. */
public class ExecutorSessionScheduler implements SessionScheduler {

    private final ScheduledExecutorService timers;

    public ExecutorSessionScheduler(ScheduledExecutorService timers) {
        this.timers = timers;
    }

    @Override
    public Cancellable schedule(Duration delay, Runnable task) {
        ScheduledFuture<?> future = timers.schedule(task, delay.toMillis(), TimeUnit.MILLISECONDS);
        return () -> future.cancel(false);
    }

    @Override
    public Cancellable scheduleAtFixedRate(Duration period, Runnable task) {
        ScheduledFuture<?> future = timers.scheduleAtFixedRate(task, period.toMillis(), period.toMillis(),
                TimeUnit.MILLISECONDS);
        return () -> future.cancel(false);
    }

    @Override
    public long nowMillis() {
        return System.nanoTime() / 1_000_000;
    }
}
