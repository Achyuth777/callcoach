package com.callcoach.realtime.session;

import com.callcoach.realtime.plan.InterviewControl;

/** What the actor must do after a transition. The state machine only decides; the actor does the I/O. */
public sealed interface SessionEffect {

    record SendState(SessionState state) implements SessionEffect {
    }

    record SendError(String code, boolean retryable, String message) implements SessionEffect {
    }

    /** Check the LLM and the daily limit, mark the interview IN_PROGRESS, build and save the plan. */
    record BeginInterview() implements SessionEffect {
    }

    /** Save the candidate turn and send {@code transcript.final}. */
    record SaveCandidateTurn(int turnId, String text, int questionIndex, SpeechTiming timing)
            implements SessionEffect {
    }

    /** Start an LLM call whose reply becomes interviewer turn {@code turnId}. */
    record RequestReply(int turnId, int questionIndex, boolean wrapUp) implements SessionEffect {
    }

    /** Save the interviewer turn and send {@code interviewer.text_end}. */
    record CompleteReply(int turnId, String text, int questionIndex, InterviewControl control) implements SessionEffect {
    }

    /** A reply failed: save and close whatever text was already streamed. */
    record AbandonReply(int turnId, String partialText, int questionIndex) implements SessionEffect {
    }

    /** Stop the running LLM call; when ending, save the text already streamed. */
    record CancelReply(boolean savePartial, int questionIndex) implements SessionEffect {
    }

    /** {@code question.repeat}: send the last interviewer turn again. */
    record ReplayInterviewerTurn(int turnId, String text, InterviewControl control) implements SessionEffect {
    }

    /** If {@code playback.finished} does not come in time, fire {@code WatchdogFired(generation)}. */
    record StartWatchdog(int generation, long delayMillis) implements SessionEffect {
    }

    record PauseClock() implements SessionEffect {
    }

    record ResumeClock() implements SessionEffect {
    }

    /** Finish the session: persist the outcome if the interview had started, send {@code session.ended}, close. */
    record End(EndReason reason, boolean interviewStarted) implements SessionEffect {
    }
}
