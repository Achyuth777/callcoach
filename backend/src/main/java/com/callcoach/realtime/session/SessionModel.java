package com.callcoach.realtime.session;

import com.callcoach.realtime.plan.InterviewControl;

/**
 * The state machine's whole state for one session. Immutable: every transition returns a new model.
 *
 * @param questionIndex      the planned topic currently being asked about
 * @param nextSeq            next turn number ({@code interview_turns.seq}, the protocol's {@code turnId})
 * @param interviewerTurns   interviewer turns delivered so far
 * @param lastInterviewer    the last interviewer turn, for {@code question.repeat} and playback matching
 * @param pendingReplyTurnId turn id of the running LLM call, or -1
 * @param replyFailed        the last reply failed, so {@code reply.retry} is allowed
 * @param endAfterPlayback   the interviewer said goodbye ({@code <<end>>}): end once it has been spoken
 * @param wrapUp             the soft wrap-up point passed, or the interviewer started wrapping up
 * @param speakGeneration    increases each time a turn starts being spoken, so a stale watchdog is ignored
 */
public record SessionModel(SessionState state, boolean started, int questionIndex, int nextSeq,
                           int interviewerTurns, SpokenTurn lastInterviewer, int pendingReplyTurnId,
                           boolean replyFailed, boolean endAfterPlayback, boolean wrapUp, int speakGeneration) {

    /** An interviewer turn as delivered. */
    public record SpokenTurn(int turnId, String text, InterviewControl control) {
    }

    public static SessionModel initial() {
        return new SessionModel(SessionState.READY, false, 0, 0, 0, null, -1, false, false, false, 0);
    }

    Builder with() {
        return new Builder(this);
    }

    static final class Builder {
        SessionState state;
        boolean started;
        int questionIndex;
        int nextSeq;
        int interviewerTurns;
        SpokenTurn lastInterviewer;
        int pendingReplyTurnId;
        boolean replyFailed;
        boolean endAfterPlayback;
        boolean wrapUp;
        int speakGeneration;

        private Builder(SessionModel m) {
            state = m.state;
            started = m.started;
            questionIndex = m.questionIndex;
            nextSeq = m.nextSeq;
            interviewerTurns = m.interviewerTurns;
            lastInterviewer = m.lastInterviewer;
            pendingReplyTurnId = m.pendingReplyTurnId;
            replyFailed = m.replyFailed;
            endAfterPlayback = m.endAfterPlayback;
            wrapUp = m.wrapUp;
            speakGeneration = m.speakGeneration;
        }

        Builder state(SessionState value) { state = value; return this; }
        Builder started(boolean value) { started = value; return this; }
        Builder questionIndex(int value) { questionIndex = value; return this; }
        Builder nextSeq(int value) { nextSeq = value; return this; }
        Builder interviewerTurns(int value) { interviewerTurns = value; return this; }
        Builder lastInterviewer(SpokenTurn value) { lastInterviewer = value; return this; }
        Builder pendingReplyTurnId(int value) { pendingReplyTurnId = value; return this; }
        Builder replyFailed(boolean value) { replyFailed = value; return this; }
        Builder endAfterPlayback(boolean value) { endAfterPlayback = value; return this; }
        Builder wrapUp(boolean value) { wrapUp = value; return this; }
        Builder speakGeneration(int value) { speakGeneration = value; return this; }

        SessionModel build() {
            return new SessionModel(state, started, questionIndex, nextSeq, interviewerTurns, lastInterviewer,
                    pendingReplyTurnId, replyFailed, endAfterPlayback, wrapUp, speakGeneration);
        }
    }
}
