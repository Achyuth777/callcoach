package com.callcoach.realtime.session;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

import com.callcoach.ai.llm.Cancellable;

/** Virtual time for tests: nothing runs until {@link #advance}. */
final class ManualScheduler implements SessionScheduler {

    private long now;
    private long sequence;
    private final List<Task> tasks = new ArrayList<>();

    private final class Task {
        long due;
        final long period;
        final long order = sequence++;
        final Runnable action;
        boolean cancelled;

        Task(long due, long period, Runnable action) {
            this.due = due;
            this.period = period;
            this.action = action;
        }
    }

    @Override
    public Cancellable schedule(Duration delay, Runnable task) {
        Task t = new Task(now + delay.toMillis(), 0, task);
        tasks.add(t);
        return () -> t.cancelled = true;
    }

    @Override
    public Cancellable scheduleAtFixedRate(Duration period, Runnable task) {
        Task t = new Task(now + period.toMillis(), period.toMillis(), task);
        tasks.add(t);
        return () -> t.cancelled = true;
    }

    @Override
    public long nowMillis() {
        return now;
    }

    void advance(Duration duration) {
        long target = now + duration.toMillis();
        while (true) {
            Task next = tasks.stream().filter(t -> !t.cancelled && t.due <= target)
                    .min(Comparator.<Task>comparingLong(t -> t.due).thenComparingLong(t -> t.order)).orElse(null);
            if (next == null) {
                break;
            }
            now = next.due;
            if (next.period > 0) {
                next.due += next.period;
            } else {
                next.cancelled = true;
            }
            next.action.run();
        }
        now = target;
    }

    long pending() {
        return tasks.stream().filter(t -> !t.cancelled).count();
    }
}
