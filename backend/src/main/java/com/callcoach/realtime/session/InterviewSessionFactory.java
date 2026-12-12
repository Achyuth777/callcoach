package com.callcoach.realtime.session;

import java.util.concurrent.Executor;
import java.util.function.Consumer;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.stereotype.Component;

/** Builds sessions with the shared collaborators and the shared actor thread pool. */
@Component
public class InterviewSessionFactory {

    private final SessionDependencies dependencies;
    private final Executor actorPool;

    public InterviewSessionFactory(SessionDependencies dependencies,
                                   @Qualifier("realtimeActorExecutor") Executor actorPool) {
        this.dependencies = dependencies;
        this.actorPool = actorPool;
    }

    InterviewSession create(SessionSpec spec, Consumer<InterviewSession> onEnded) {
        return new InterviewSession(spec, dependencies, new SerialExecutor(actorPool), onEnded);
    }
}
