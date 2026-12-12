package com.callcoach.realtime.session;

import com.callcoach.interview.domain.InterviewStatus;

/** Why a session ended, as sent in {@code session.ended}. */
public enum EndReason {
    CANDIDATE,
    INTERVIEWER,
    TIME_LIMIT,
    ABANDONED,
    FAILED;

    /** The interview's final status, when the interview had started. */
    public InterviewStatus outcome() {
        return switch (this) {
            case CANDIDATE, INTERVIEWER, TIME_LIMIT -> InterviewStatus.COMPLETED;
            case ABANDONED -> InterviewStatus.ABANDONED;
            case FAILED -> InterviewStatus.FAILED;
        };
    }
}
