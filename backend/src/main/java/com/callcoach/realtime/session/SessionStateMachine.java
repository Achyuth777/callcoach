package com.callcoach.realtime.session;

import java.util.ArrayList;
import java.util.List;

import com.callcoach.realtime.plan.InterviewControl;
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
import com.callcoach.realtime.session.SessionEvent.CandidateAnswered;
import com.callcoach.realtime.session.SessionEvent.ClientEvent;
import com.callcoach.realtime.session.SessionEvent.EndRequested;
import com.callcoach.realtime.session.SessionEvent.Failed;
import com.callcoach.realtime.session.SessionEvent.HardStopReached;
import com.callcoach.realtime.session.SessionEvent.PauseRequested;
import com.callcoach.realtime.session.SessionEvent.PauseTimedOut;
import com.callcoach.realtime.session.SessionEvent.PlaybackFinished;
import com.callcoach.realtime.session.SessionEvent.RepeatRequested;
import com.callcoach.realtime.session.SessionEvent.ReplyCompleted;
import com.callcoach.realtime.session.SessionEvent.ReplyFailed;
import com.callcoach.realtime.session.SessionEvent.ReplyRetryRequested;
import com.callcoach.realtime.session.SessionEvent.ResumeRequested;
import com.callcoach.realtime.session.SessionEvent.ResumeWindowExpired;
import com.callcoach.realtime.session.SessionEvent.SoftWrapUpReached;
import com.callcoach.realtime.session.SessionEvent.StartRejected;
import com.callcoach.realtime.session.SessionEvent.StartRequested;
import com.callcoach.realtime.session.SessionEvent.StartSucceeded;
import com.callcoach.realtime.session.SessionEvent.WatchdogFired;
import com.callcoach.realtime.session.SessionModel.SpokenTurn;

/**
 * The state × event table of contracts/realtime-protocol.md §4 as a pure function: no I/O, no clock, no threads.
 * Every row of the table is one branch here, and SessionStateMachineTest checks them.
 */
public final class SessionStateMachine {

    public static final int MAX_ANSWER_CHARS = 4_000;
    static final long WATCHDOG_MILLIS_PER_CHAR = 110; // measured: Windows voices speak at 78–100 ms per character
    static final long WATCHDOG_BASE_MILLIS = 5_000;

    private SessionStateMachine() {
    }

    public static Transition apply(SessionModel m, SessionEvent event) {
        if (m.state() == SessionState.ENDED) {
            return unchanged(m);
        }
        // Events that end the session or set a flag the same way in every live state.
        if (event instanceof EndRequested) {
            return end(m, EndReason.CANDIDATE);
        }
        if (event instanceof Failed) {
            return end(m, EndReason.FAILED);
        }
        if (event instanceof ResumeWindowExpired) {
            return end(m, EndReason.ABANDONED);
        }
        if (event instanceof HardStopReached) {
            return m.started() ? end(m, EndReason.TIME_LIMIT) : unchanged(m);
        }
        if (event instanceof SoftWrapUpReached) {
            return new Transition(m.with().wrapUp(true).build(), List.of());
        }
        // The browser's voice can finish after the turn is over: after the watchdog, or after a reply that failed partway.
        if (event instanceof PlaybackFinished && m.state() != SessionState.INTERVIEWER_SPEAKING) {
            return unchanged(m);
        }
        return switch (m.state()) {
            case READY -> ready(m, event);
            case THINKING -> thinking(m, event);
            case INTERVIEWER_SPEAKING -> speaking(m, event);
            case LISTENING -> listening(m, event);
            case PAUSED -> paused(m, event);
            case ENDED -> unchanged(m);
        };
    }

    private static Transition ready(SessionModel m, SessionEvent event) {
        if (event instanceof StartRequested) {
            return new Transition(m, List.of(new BeginInterview()));
        }
        if (event instanceof StartSucceeded) {
            int turnId = m.nextSeq();
            SessionModel next = m.with().started(true).state(SessionState.THINKING).nextSeq(turnId + 1)
                    .pendingReplyTurnId(turnId).build();
            return new Transition(next, List.of(new SendState(SessionState.THINKING),
                    new RequestReply(turnId, next.questionIndex(), next.wrapUp())));
        }
        if (event instanceof StartRejected rejected) {
            return new Transition(m, List.of(new SendError(rejected.code(), rejected.retryable(), rejected.message())));
        }
        return notAllowed(m, event);
    }

    private static Transition thinking(SessionModel m, SessionEvent event) {
        if (event instanceof ReplyCompleted done && done.turnId() == m.pendingReplyTurnId()) {
            boolean empty = done.text() == null || done.text().isBlank();
            if (empty && done.control() != InterviewControl.END) {
                return replyFailed(m, done.turnId(), "", false);
            }
            if (empty) { // a goodbye with no words: nothing to speak, so end now
                return end(m.with().pendingReplyTurnId(-1).build(), EndReason.INTERVIEWER);
            }
            int questionIndex = m.interviewerTurns() == 0 ? 0
                    : done.control() == InterviewControl.NEXT_QUESTION ? m.questionIndex() + 1 : m.questionIndex();
            int generation = m.speakGeneration() + 1;
            SessionModel next = m.with().state(SessionState.INTERVIEWER_SPEAKING).questionIndex(questionIndex)
                    .interviewerTurns(m.interviewerTurns() + 1)
                    .lastInterviewer(new SpokenTurn(done.turnId(), done.text(), done.control()))
                    .pendingReplyTurnId(-1).replyFailed(false)
                    .wrapUp(m.wrapUp() || done.control() == InterviewControl.WRAP_UP)
                    .endAfterPlayback(done.control() == InterviewControl.END)
                    .speakGeneration(generation).build();
            return new Transition(next, List.of(
                    new CompleteReply(done.turnId(), done.text(), questionIndex, done.control()),
                    new SendState(SessionState.INTERVIEWER_SPEAKING),
                    new StartWatchdog(generation, watchdogMillis(done.text()))));
        }
        if (event instanceof ReplyFailed failed && failed.turnId() == m.pendingReplyTurnId()) {
            return replyFailed(m, failed.turnId(), failed.partialText(), failed.quotaUsedUp());
        }
        return notAllowed(m, event);
    }

    private static Transition replyFailed(SessionModel m, int turnId, String partialText, boolean quotaUsedUp) {
        boolean spokeSomething = partialText != null && !partialText.isBlank();
        SessionModel.Builder next = m.with().state(SessionState.LISTENING).pendingReplyTurnId(-1).replyFailed(true);
        if (spokeSomething) {
            next.interviewerTurns(m.interviewerTurns() + 1)
                    .lastInterviewer(new SpokenTurn(turnId, partialText.strip(), InterviewControl.FOLLOW_UP));
        }
        return new Transition(next.build(), List.of(
                new AbandonReply(turnId, spokeSomething ? partialText.strip() : "", m.questionIndex()),
                quotaUsedUp
                        ? new SendError("DAILY_LIMIT", false, "Today's free AI quota is used up, so the interviewer "
                                + "can't go on. End the interview: your answers are saved, and the report follows "
                                + "when the quota is back.")
                        : new SendError("LLM_UNAVAILABLE", true,
                                "The interviewer could not answer just now. Try again."),
                new SendState(SessionState.LISTENING)));
    }

    private static Transition speaking(SessionModel m, SessionEvent event) {
        boolean finished = event instanceof PlaybackFinished playback && m.lastInterviewer() != null
                && playback.turnId() == m.lastInterviewer().turnId();
        boolean timedOut = event instanceof WatchdogFired watchdog && watchdog.generation() == m.speakGeneration();
        if (finished || timedOut) {
            if (m.endAfterPlayback()) {
                return end(m, EndReason.INTERVIEWER);
            }
            return new Transition(m.with().state(SessionState.LISTENING).build(),
                    List.of(new SendState(SessionState.LISTENING)));
        }
        if (event instanceof PlaybackFinished) {
            return unchanged(m); // an older turn: ignored, as the contract says
        }
        if (event instanceof PauseRequested) {
            return pause(m);
        }
        return notAllowed(m, event);
    }

    private static Transition listening(SessionModel m, SessionEvent event) {
        if (event instanceof CandidateAnswered answered) {
            String text = answered.text() == null ? "" : answered.text().strip();
            if (text.isEmpty() || text.length() > MAX_ANSWER_CHARS) {
                return new Transition(m, List.of(new SendError("PROTOCOL", false,
                        "An answer must be 1 to " + MAX_ANSWER_CHARS + " characters.")));
            }
            int candidateTurn = m.nextSeq();
            int replyTurn = candidateTurn + 1;
            SessionModel next = m.with().state(SessionState.THINKING).nextSeq(replyTurn + 1)
                    .pendingReplyTurnId(replyTurn).replyFailed(false).build();
            return new Transition(next, List.of(new SaveCandidateTurn(candidateTurn, text, m.questionIndex(),
                    answered.timing()),
                    new SendState(SessionState.THINKING),
                    new RequestReply(replyTurn, m.questionIndex(), m.wrapUp())));
        }
        if (event instanceof ReplyRetryRequested && m.replyFailed()) {
            int replyTurn = m.nextSeq();
            SessionModel next = m.with().state(SessionState.THINKING).nextSeq(replyTurn + 1)
                    .pendingReplyTurnId(replyTurn).replyFailed(false).build();
            return new Transition(next, List.of(new SendState(SessionState.THINKING),
                    new RequestReply(replyTurn, m.questionIndex(), m.wrapUp())));
        }
        if (event instanceof RepeatRequested && m.lastInterviewer() != null) {
            SpokenTurn last = m.lastInterviewer();
            int generation = m.speakGeneration() + 1;
            SessionModel next = m.with().state(SessionState.INTERVIEWER_SPEAKING).speakGeneration(generation).build();
            return new Transition(next, List.of(new ReplayInterviewerTurn(last.turnId(), last.text(), last.control()),
                    new SendState(SessionState.INTERVIEWER_SPEAKING),
                    new StartWatchdog(generation, watchdogMillis(last.text()))));
        }
        if (event instanceof PauseRequested) {
            return pause(m);
        }
        return notAllowed(m, event);
    }

    private static Transition paused(SessionModel m, SessionEvent event) {
        if (event instanceof ResumeRequested) {
            if (m.endAfterPlayback()) { // paused during the goodbye: it counts as delivered
                return end(m, EndReason.INTERVIEWER);
            }
            return new Transition(m.with().state(SessionState.LISTENING).build(),
                    List.of(new ResumeClock(), new SendState(SessionState.LISTENING)));
        }
        if (event instanceof PauseTimedOut) {
            return end(m, EndReason.ABANDONED);
        }
        return notAllowed(m, event);
    }

    private static Transition pause(SessionModel m) {
        return new Transition(m.with().state(SessionState.PAUSED).build(),
                List.of(new PauseClock(), new SendState(SessionState.PAUSED)));
    }

    private static Transition end(SessionModel m, EndReason reason) {
        List<SessionEffect> effects = new ArrayList<>();
        if (m.state() == SessionState.THINKING) {
            effects.add(new CancelReply(true, m.questionIndex()));
        }
        effects.add(new SendState(SessionState.ENDED));
        effects.add(new End(reason, m.started()));
        return new Transition(m.with().state(SessionState.ENDED).pendingReplyTurnId(-1).build(), effects);
    }

    /** A client message not allowed now gets a PROTOCOL error; a stale server event is dropped. */
    private static Transition notAllowed(SessionModel m, SessionEvent event) {
        if (event instanceof ClientEvent client) {
            return new Transition(m, List.of(new SendError("PROTOCOL", false,
                    client.messageType() + " is not allowed in state " + m.state())));
        }
        return unchanged(m);
    }

    private static Transition unchanged(SessionModel m) {
        return new Transition(m, List.of());
    }

    static long watchdogMillis(String text) {
        return WATCHDOG_MILLIS_PER_CHAR * text.length() + WATCHDOG_BASE_MILLIS;
    }
}
