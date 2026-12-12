package com.callcoach.realtime;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.atomic.AtomicInteger;

import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.scheduling.annotation.EnableScheduling;

import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmProperties;
import com.callcoach.ai.prompt.InterviewerPrompts;
import com.callcoach.realtime.plan.QuestionPlanner;
import com.callcoach.realtime.session.ExecutorSessionScheduler;
import com.callcoach.realtime.session.SessionDependencies;
import com.callcoach.realtime.session.SessionScheduler;
import com.callcoach.realtime.session.SessionStore;

/** Threads and shared collaborators for live sessions; scheduling runs the sweeper. */
@Configuration
@EnableScheduling
public class RealtimeConfig {

    /** Runs all session mailboxes; tasks are short (a DB write at most), so a small pool serves many sessions. */
    @Bean(destroyMethod = "shutdownNow")
    public ExecutorService realtimeActorExecutor(RealtimeProperties properties) {
        return Executors.newFixedThreadPool(properties.actorThreads(), daemon("session-actor-"));
    }

    @Bean(destroyMethod = "shutdownNow")
    public ScheduledExecutorService realtimeTimers() {
        return Executors.newScheduledThreadPool(2, daemon("session-timer-"));
    }

    @Bean
    public SessionScheduler sessionScheduler(ScheduledExecutorService realtimeTimers) {
        return new ExecutorSessionScheduler(realtimeTimers);
    }

    @Bean
    public SessionDependencies sessionDependencies(InterviewerLlm llm, LlmProperties llmProperties,
                                                   InterviewerPrompts prompts, QuestionPlanner planner,
                                                   SessionStore store, SessionScheduler scheduler,
                                                   RealtimeProperties properties) {
        return new SessionDependencies(llm, llmProperties, prompts, planner, store, scheduler, properties);
    }

    private static ThreadFactory daemon(String prefix) {
        AtomicInteger counter = new AtomicInteger();
        return runnable -> {
            Thread thread = new Thread(runnable, prefix + counter.incrementAndGet());
            thread.setDaemon(true);
            return thread;
        };
    }
}
