package com.callcoach.ai.llm;

/** Stops a running reply. After {@code cancel()} no further listener calls are made. Safe to call twice. */
@FunctionalInterface
public interface Cancellable {

    void cancel();
}
