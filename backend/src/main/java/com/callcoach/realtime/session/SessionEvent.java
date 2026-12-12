package com.callcoach.realtime.session;

import com.callcoach.realtime.plan.InterviewControl;

/**
 * Inputs to the state machine. {@link ClientEvent}s come from the browser and get a {@code PROTOCOL} error when
 * they are not allowed in the current state; the others come from the server (timers, the LLM, persistence) and
 * are ignored when they no longer apply.
 */
public sealed interface SessionEvent {

    /** Sent by the browser. */
    sealed interface ClientEvent extends SessionEvent {
        /** The protocol message name, for error messages. */
        String messageType();
    }

    record StartRequested() implements ClientEvent {
        public String messageType() { return "session.start"; }
    }

    /** {@code turn.final} or {@code answer.text}. {@code timing} is null for typed answers and older clients. */
    record CandidateAnswered(String text, SpeechTiming timing) implements ClientEvent {
        public CandidateAnswered(String text) {
            this(text, null);
        }

        public String messageType() { return "turn.final"; }
    }

    record ReplyRetryRequested() implements ClientEvent {
        public String messageType() { return "reply.retry"; }
    }

    record PlaybackFinished(int turnId) implements ClientEvent {
        public String messageType() { return "playback.finished"; }
    }

    record RepeatRequested() implements ClientEvent {
        public String messageType() { return "question.repeat"; }
    }

    record PauseRequested() implements ClientEvent {
        public String messageType() { return "session.pause"; }
    }

    record ResumeRequested() implements ClientEvent {
        public String messageType() { return "session.resume"; }
    }

    record EndRequested() implements ClientEvent {
        public String messageType() { return "session.end"; }
    }

    /** The interview was marked IN_PROGRESS and its start recorded. */
    record StartSucceeded() implements SessionEvent {
    }

    /** The interview could not start; {@code code} is a protocol error code. */
    record StartRejected(String code, boolean retryable, String message) implements SessionEvent {
    }

    /** {@code text} is the speech with the control line removed. */
    record ReplyCompleted(int turnId, String text, InterviewControl control) implements SessionEvent {
    }

    /** {@code partialText} is what was already streamed to the browser (may be empty). */
    /** @param quotaUsedUp the LLM's daily quota is gone, so trying again today cannot help */
    record ReplyFailed(int turnId, String partialText, boolean quotaUsedUp) implements SessionEvent {
    }

    record WatchdogFired(int generation) implements SessionEvent {
    }

    record SoftWrapUpReached() implements SessionEvent {
    }

    record HardStopReached() implements SessionEvent {
    }

    record PauseTimedOut() implements SessionEvent {
    }

    record ResumeWindowExpired() implements SessionEvent {
    }

    /** An unexpected server error: the session cannot go on. */
    record Failed() implements SessionEvent {
    }
}
