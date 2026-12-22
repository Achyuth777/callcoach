package com.callcoach.realtime.session;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.Executor;
import java.util.function.Consumer;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.callcoach.ai.llm.Cancellable;
import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.ai.llm.LlmRequest;
import com.callcoach.ai.llm.LlmRequest.Speaker;
import com.callcoach.ai.llm.LlmResult;
import com.callcoach.ai.llm.ReplyListener;
import com.callcoach.ai.prompt.InterviewerPromptInput;
import com.callcoach.ai.prompt.InterviewerPrompts;
import com.callcoach.common.logging.LogContext;
import com.callcoach.interview.domain.AnotherInterviewLiveException;
import com.callcoach.interview.domain.ConsentRequiredException;
import com.callcoach.interview.domain.EmailNotVerifiedException;
import com.callcoach.interview.domain.DailyLimitReachedException;
import com.callcoach.interview.domain.InterviewNotStartableException;
import com.callcoach.realtime.RealtimeProperties;
import com.callcoach.user.domain.GuestRestrictionException;
import com.callcoach.realtime.plan.ControlLineFilter;
import com.callcoach.realtime.plan.InterviewControl;
import com.callcoach.realtime.plan.QuestionPlan;
import com.callcoach.realtime.protocol.ServerMessage;
import com.callcoach.realtime.session.SessionEffect.AbandonReply;
import com.callcoach.realtime.session.SessionEffect.BeginInterview;
import com.callcoach.realtime.session.SessionEffect.CancelReply;
import com.callcoach.realtime.session.SessionEffect.CompleteReply;
import com.callcoach.realtime.session.SessionEffect.End;
import com.callcoach.realtime.session.SessionEffect.PauseClock;
import com.callcoach.realtime.session.SessionEffect.ReplayInterviewerTurn;
import com.callcoach.realtime.session.SessionEffect.RequestReply;
import com.callcoach.realtime.session.SessionEffect.ResumeClock;
import com.callcoach.realtime.session.SessionEffect.SaveCandidateTurn;
import com.callcoach.realtime.session.SessionEffect.SendError;
import com.callcoach.realtime.session.SessionEffect.SendState;
import com.callcoach.realtime.session.SessionEffect.StartWatchdog;
import com.callcoach.realtime.session.SessionEvent.ClientEvent;
import com.callcoach.usage.LlmBudgetExhaustedException;

/**
 * The actor for one live interview (ARCHITECTURE §3.1). Everything that touches its state runs through one serial
 * mailbox: client messages, LLM callbacks, timers and attach/detach. The state machine decides; this class carries
 * out the effects (sending, saving, calling the LLM, timers). Public methods are thread-safe and only post.
 */
public final class InterviewSession {

    private static final Logger log = LoggerFactory.getLogger(InterviewSession.class);

    private final SessionSpec spec;
    private final SessionDependencies deps;
    private final RealtimeProperties props;
    private final Executor mailbox;
    private final Consumer<InterviewSession> onEnded;

    // Actor-confined: read and written only by mailbox tasks.
    private SessionModel model = SessionModel.initial();
    private SessionOutput output;
    private final List<SessionTurn> turns = new ArrayList<>();
    private final ActiveClock clock;
    private QuestionPlan plan;
    private int replyCall;
    private Cancellable reply;
    private ControlLineFilter filter;
    private int replyTurnId = -1;
    private long replyStartMillis;
    private long firstDeltaMillis;
    private Cancellable watchdog;
    private Cancellable softWrapUp;
    private Cancellable hardStop;
    private Cancellable ticker;
    private Cancellable pauseTimeout;
    private Cancellable resumeWindow;
    private Cancellable heartbeat;

    private volatile SessionState publicState = SessionState.READY;

    InterviewSession(SessionSpec spec, SessionDependencies deps, Executor mailbox,
                     Consumer<InterviewSession> onEnded) {
        this.spec = spec;
        this.deps = deps;
        this.props = deps.properties();
        this.mailbox = mailbox;
        this.onEnded = onEnded;
        this.clock = new ActiveClock(deps.scheduler()::nowMillis);
    }

    public UUID interviewId() {
        return spec.interviewId();
    }

    public UUID userId() {
        return spec.userId();
    }

    /** The current state, for monitoring and tests (may lag the actor by one task). */
    public SessionState state() {
        return publicState;
    }

    public boolean isEnded() {
        return publicState == SessionState.ENDED;
    }

    /** A connection opens (or takes over): it gets a snapshot; an older connection is closed with 4001. */
    public void attach(SessionOutput connection) {
        post(() -> {
            if (model.state() == SessionState.ENDED) {
                connection.close(SessionOutput.CLOSE_NORMAL, "ended");
                return;
            }
            if (output != null && output != connection) {
                output.close(SessionOutput.CLOSE_REPLACED, "replaced");
            }
            output = connection;
            cancel(resumeWindow);
            send(snapshot());
        });
    }

    /** A connection closed: keep the session for the resume window, then end it as abandoned. */
    public void detach(SessionOutput connection) {
        post(() -> {
            if (output != connection) {
                return;
            }
            output = null;
            if (model.state() != SessionState.ENDED) {
                resumeWindow = deps.scheduler().schedule(props.resumeWindow(),
                        () -> post(() -> handle(new SessionEvent.ResumeWindowExpired())));
            }
        });
    }

    public void receive(ClientEvent event) {
        post(() -> handle(event));
    }

    /** Answers a {@code ping} on the current connection. */
    public void ping() {
        post(() -> send(new ServerMessage.Pong()));
    }

    /** The account is gone: stop the LLM call and close the connection. Nothing is saved. */
    void discard() {
        post(() -> {
            if (model.state() != SessionState.ENDED) {
                endWithoutSaving(EndReason.ABANDONED);
            }
        });
    }

    private void endWithoutSaving(EndReason reason) {
        model = model.with().state(SessionState.ENDED).build();
        publicState = SessionState.ENDED;
        finish(new End(reason, false));
    }

    // ---- mailbox ----

    private void post(Runnable task) {
        mailbox.execute(() -> LogContext.withInterview(spec.interviewId(), () -> {
            try {
                task.run();
            } catch (RuntimeException e) {
                fail(e);
            }
        }));
    }

    private void fail(RuntimeException cause) {
        log.error("session.failed state={}", model.state(), cause);
        if (model.state() == SessionState.ENDED) {
            return;
        }
        try {
            send(new ServerMessage.Error("INTERNAL", true, "Something went wrong on our side."));
            handle(new SessionEvent.Failed());
        } catch (RuntimeException again) {
            // Ending normally failed too: end without saving any more turns.
            log.error("session.fail_cleanup_failed", again);
            boolean started = model.started();
            model = model.with().state(SessionState.ENDED).build();
            publicState = SessionState.ENDED;
            finish(new End(EndReason.FAILED, started));
        }
    }

    private void handle(SessionEvent event) {
        Transition transition = SessionStateMachine.apply(model, event);
        model = transition.model();
        publicState = model.state();
        for (SessionEffect effect : transition.effects()) {
            run(effect);
        }
    }

    private void run(SessionEffect effect) {
        if (effect instanceof SendState s) {
            send(new ServerMessage.State(s.state().name()));
        } else if (effect instanceof SendError e) {
            send(new ServerMessage.Error(e.code(), e.retryable(), e.message()));
        } else if (effect instanceof BeginInterview) {
            begin();
        } else if (effect instanceof SaveCandidateTurn c) {
            save(new SessionTurn(c.turnId(), Speaker.CANDIDATE, c.text(), c.questionIndex(), clock.activeMillis(),
                    c.timing()));
            send(new ServerMessage.TranscriptFinal(id(c.turnId()), c.text()));
        } else if (effect instanceof RequestReply r) {
            requestReply(r);
        } else if (effect instanceof CompleteReply c) {
            stopReply();
            save(new SessionTurn(c.turnId(), Speaker.INTERVIEWER, c.text(), c.questionIndex(), replyOffset()));
            send(new ServerMessage.InterviewerTextEnd(id(c.turnId()), c.control().wireValue()));
        } else if (effect instanceof AbandonReply a) {
            stopReply();
            if (!a.partialText().isEmpty()) {
                save(new SessionTurn(a.turnId(), Speaker.INTERVIEWER, a.partialText(), a.questionIndex(),
                        replyOffset()));
                send(new ServerMessage.InterviewerTextEnd(id(a.turnId()), InterviewControl.FOLLOW_UP.wireValue()));
            }
        } else if (effect instanceof CancelReply c) {
            String partial = filter == null ? "" : filter.spokenText();
            int turnId = replyTurnId;
            stopReply();
            if (c.savePartial() && !partial.isBlank() && turnId >= 0) {
                save(new SessionTurn(turnId, Speaker.INTERVIEWER, partial, c.questionIndex(), replyOffset()));
            }
        } else if (effect instanceof ReplayInterviewerTurn r) {
            send(new ServerMessage.InterviewerText(id(r.turnId()), r.text()));
            send(new ServerMessage.InterviewerTextEnd(id(r.turnId()), r.control().wireValue()));
        } else if (effect instanceof StartWatchdog w) {
            cancel(watchdog);
            watchdog = deps.scheduler().schedule(Duration.ofMillis(w.delayMillis()),
                    () -> post(() -> handle(new SessionEvent.WatchdogFired(w.generation()))));
        } else if (effect instanceof PauseClock) {
            clock.pause();
            cancelClockTimers();
            pauseTimeout = deps.scheduler().schedule(props.pauseLimit(),
                    () -> post(() -> handle(new SessionEvent.PauseTimedOut())));
        } else if (effect instanceof ResumeClock) {
            cancel(pauseTimeout);
            clock.resume();
            scheduleClockTimers();
        } else if (effect instanceof End e) {
            finish(e);
        } else {
            throw new IllegalStateException("Unhandled effect " + effect);
        }
    }

    // ---- effects ----

    private void begin() {
        if (!deps.llm().available()) {
            handle(new SessionEvent.StartRejected("LLM_UNAVAILABLE", true,
                    "The interviewer is not available right now. Please try again later."));
            return;
        }
        QuestionPlan newPlan = deps.planner().plan(spec.interviewId(), spec.type(), spec.durationMinutes());
        try {
            deps.store().start(spec, InterviewerPrompts.VERSION, deps.llm().primaryModel(), newPlan);
        } catch (DailyLimitReachedException e) {
            handle(new SessionEvent.StartRejected("DAILY_LIMIT", false,
                    "You have used all of today's interviews. They reset at midnight Pacific time."));
            return;
        } catch (LlmBudgetExhaustedException e) {
            handle(new SessionEvent.StartRejected("DAILY_LIMIT", false,
                    "Today's free AI quota is used up, so no interview can start now. It resets at midnight Pacific "
                            + "time. This interview stays ready for you."));
            return;
        } catch (AnotherInterviewLiveException e) {
            handle(new SessionEvent.StartRejected("ANOTHER_INTERVIEW_LIVE", false,
                    "Another of your interviews is in progress. End it before starting this one."));
            return;
        } catch (InterviewNotStartableException e) {
            handle(new SessionEvent.StartRejected("PROTOCOL", false, "This interview has already been started."));
            return;
        } catch (GuestRestrictionException e) {
            handle(new SessionEvent.StartRejected("DAILY_LIMIT", false, e.getMessage()));
            return;
        } catch (EmailNotVerifiedException e) {
            handle(new SessionEvent.StartRejected("PROTOCOL", false, "Please confirm your email address first."));
            return;
        } catch (ConsentRequiredException e) {
            handle(new SessionEvent.StartRejected("PROTOCOL", false, "Please accept the current consent first."));
            return;
        }
        plan = newPlan;
        clock.start();
        scheduleClockTimers();
        heartbeat = deps.scheduler().scheduleAtFixedRate(props.heartbeatPeriod(), () -> post(this::beat));
        log.info("session.started type={} minutes={} topics={}", spec.type(), spec.durationMinutes(), plan.size());
        handle(new SessionEvent.StartSucceeded());
    }

    private void requestReply(RequestReply r) {
        stopReply();
        int call = ++replyCall;
        replyTurnId = r.turnId();
        filter = new ControlLineFilter();
        replyStartMillis = deps.scheduler().nowMillis();
        firstDeltaMillis = -1;
        LlmRequest request = new LlmRequest(deps.prompts().systemPrompt(promptInput(r)), history(),
                deps.llmProperties().maxOutputTokens(), deps.llmProperties().temperature());
        reply = deps.llm().streamReply(request, new ReplyListener() {
            @Override
            public void onDelta(String text) {
                post(() -> onReplyDelta(call, text));
            }

            @Override
            public void onComplete(LlmResult result) {
                post(() -> onReplyComplete(call, result));
            }

            @Override
            public void onError(LlmFailure failure) {
                post(() -> onReplyError(call, failure));
            }
        });
    }

    private void onReplyDelta(int call, String text) {
        if (call != replyCall) {
            return;
        }
        String speech = filter.accept(text);
        if (!speech.isEmpty()) {
            if (firstDeltaMillis < 0) {
                firstDeltaMillis = deps.scheduler().nowMillis();
            }
            send(new ServerMessage.InterviewerText(id(replyTurnId), speech));
        }
    }

    private void onReplyComplete(int call, LlmResult result) {
        if (call != replyCall) {
            return;
        }
        reply = null;
        String tail = filter.finish();
        if (!tail.isEmpty()) {
            send(new ServerMessage.InterviewerText(id(replyTurnId), tail));
        }
        deps.store().recordLlmUsage(spec, result.provider(), result.attempts(), result.inputTokens(),
                result.outputTokens());
        long now = deps.scheduler().nowMillis();
        log.info("session.reply turnId={} model={} attempts={} firstTextMs={} totalMs={} control={} controlPresent={}",
                replyTurnId, result.model(), result.attempts(),
                firstDeltaMillis < 0 ? -1 : firstDeltaMillis - replyStartMillis, now - replyStartMillis,
                filter.control().wireValue(), filter.controlPresent());
        handle(new SessionEvent.ReplyCompleted(replyTurnId, filter.spokenText(), filter.control()));
    }

    private void onReplyError(int call, LlmFailure failure) {
        if (call != replyCall) {
            return;
        }
        reply = null;
        if (failure.attempts() > 0) {
            deps.store().recordLlmUsage(spec, deps.llm().provider(), failure.attempts(), 0, 0);
        }
        log.warn("session.reply_failed turnId={} reason={} attempts={}",
                replyTurnId, failure.reason(), failure.attempts());
        boolean quotaUsedUp = LlmFailure.DAILY_QUOTA.equals(failure.reason());
        if (quotaUsedUp) {
            deps.store().llmQuotaUsedUp();
        }
        handle(new SessionEvent.ReplyFailed(replyTurnId, filter.spokenText(), quotaUsedUp));
    }

    /**
     * Cancels the running call and forgets the reply; callbacks still queued for it are ignored because the call
     * number moves on.
     */
    private void stopReply() {
        replyCall++;
        if (reply != null) {
            reply.cancel();
            reply = null;
        }
        filter = null;
        replyTurnId = -1;
    }

    private InterviewerPromptInput promptInput(RequestReply r) {
        long remainingSeconds = remainingSeconds();
        int remainingMinutes = (int) Math.max(0, (remainingSeconds + 59) / 60);
        return new InterviewerPromptInput(spec.persona(), spec.type(), spec.targetRole(), spec.seniority(),
                spec.difficulty(), spec.durationMinutes(), plan, r.questionIndex(), remainingMinutes, r.wrapUp());
    }

    /** The conversation for the LLM: the opening instruction, then the turns, with same-speaker turns merged. */
    private List<LlmRequest.Message> history() {
        List<LlmRequest.Message> messages = new ArrayList<>();
        messages.add(new LlmRequest.Message(Speaker.CANDIDATE, deps.prompts().openingMessage()));
        for (SessionTurn turn : turns) {
            LlmRequest.Message last = messages.get(messages.size() - 1);
            if (last.speaker() == turn.speaker()) {
                messages.set(messages.size() - 1,
                        new LlmRequest.Message(turn.speaker(), last.text() + "\n\n" + turn.text()));
            } else {
                messages.add(new LlmRequest.Message(turn.speaker(), turn.text()));
            }
        }
        if (messages.get(messages.size() - 1).speaker() == Speaker.INTERVIEWER) {
            messages.add(new LlmRequest.Message(Speaker.CANDIDATE, deps.prompts().continueMessage()));
        }
        return messages;
    }

    private void save(SessionTurn turn) {
        deps.store().saveTurn(spec.interviewId(), turn);
        turns.add(turn);
    }

    private long replyOffset() {
        return Math.max(0, clock.activeMillis() - (deps.scheduler().nowMillis() - replyStartMillis));
    }

    private void scheduleClockTimers() {
        cancelClockTimers();
        long active = clock.activeMillis();
        long planned = spec.durationMinutes() * 60_000L;
        long softAt = planned - props.softWrapUpBefore().toMillis();
        long hardAt = planned + props.hardStopAfter().toMillis();
        softWrapUp = deps.scheduler().schedule(Duration.ofMillis(Math.max(0, softAt - active)),
                () -> post(() -> handle(new SessionEvent.SoftWrapUpReached())));
        hardStop = deps.scheduler().schedule(Duration.ofMillis(Math.max(0, hardAt - active)),
                () -> post(() -> handle(new SessionEvent.HardStopReached())));
        ticker = deps.scheduler().scheduleAtFixedRate(props.timerPeriod(), () -> post(this::sendTimer));
    }

    /** Runs even while paused, so the sweeper never abandons a live interview. A failed write is not fatal. */
    private void beat() {
        if (model.state() == SessionState.ENDED) {
            return;
        }
        try {
            deps.store().heartbeat(spec.interviewId());
        } catch (RuntimeException e) {
            log.warn("session.heartbeat_failed", e);
        }
    }

    private void sendTimer() {
        if (model.state() != SessionState.ENDED && model.state() != SessionState.PAUSED) {
            send(new ServerMessage.Timer(clock.activeSeconds(), remainingSeconds()));
        }
    }

    private long remainingSeconds() {
        return Math.max(0, spec.durationMinutes() * 60L - clock.activeSeconds());
    }

    private void finish(End end) {
        cancelTimers();
        stopReply();
        if (end.interviewStarted()) {
            try {
                deps.store().end(spec.interviewId(), end.reason().outcome(), clock.activeSeconds());
            } catch (RuntimeException e) {
                log.error("session.end_not_saved", e); // the sweeper retries (4.5)
            }
        }
        send(new ServerMessage.SessionEnded(end.reason().name()));
        closeOutput();
        log.info("session.ended reason={} activeSeconds={} turns={}",
                end.reason(), clock.activeSeconds(), turns.size());
        onEnded.accept(this);
    }

    private ServerMessage.Snapshot snapshot() {
        List<ServerMessage.SnapshotTurn> list = new ArrayList<>();
        for (SessionTurn turn : turns) {
            list.add(new ServerMessage.SnapshotTurn(id(turn.turnId()), turn.speaker().name(), turn.text()));
        }
        // A reply in progress is not saved yet, and its earlier deltas are never sent again.
        if (model.state() == SessionState.THINKING && filter != null && !filter.releasedText().isBlank()) {
            list.add(new ServerMessage.SnapshotTurn(id(replyTurnId), Speaker.INTERVIEWER.name(),
                    filter.releasedText(), true));
        }
        return new ServerMessage.Snapshot(model.state().name(), list, clock.activeSeconds(), remainingSeconds());
    }

    private void send(ServerMessage message) {
        if (output != null) {
            output.send(message);
        }
    }

    private void closeOutput() {
        if (output != null) {
            output.close(SessionOutput.CLOSE_NORMAL, "ended");
            output = null;
        }
    }

    private void cancelClockTimers() {
        cancel(softWrapUp);
        cancel(hardStop);
        cancel(ticker);
    }

    private void cancelTimers() {
        cancelClockTimers();
        cancel(watchdog);
        cancel(pauseTimeout);
        cancel(resumeWindow);
        cancel(heartbeat);
    }

    private static void cancel(Cancellable timer) {
        if (timer != null) {
            timer.cancel();
        }
    }

    private static String id(int turnId) {
        return Integer.toString(turnId);
    }
}
