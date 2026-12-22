package com.callcoach.realtime.session;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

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
import com.callcoach.realtime.session.SessionEvent.EndRequested;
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

/** One test per row (or cell group) of the state × event table in contracts/realtime-protocol.md §4. */
class SessionStateMachineTest {

    private SessionModel model = SessionModel.initial();
    private List<SessionEffect> effects;

    private void on(SessionEvent event) {
        Transition t = SessionStateMachine.apply(model, event);
        model = t.model();
        effects = t.effects();
    }

    /** READY → greeting delivered → LISTENING, with turn 0 spoken. */
    private void toListening() {
        on(new StartSucceeded());
        on(new ReplyCompleted(0, "Hello. Tell me about yourself?", InterviewControl.NEXT_QUESTION));
        on(new PlaybackFinished(0));
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
    }

    @Test
    void startAsksTheActorToBeginAndStaysReady() {
        on(new StartRequested());
        assertThat(model.state()).isEqualTo(SessionState.READY);
        assertThat(effects).containsExactly(new BeginInterview());
    }

    @Test
    void aSuccessfulStartRequestsTheGreetingAsTurnZero() {
        on(new StartSucceeded());
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
        assertThat(model.started()).isTrue();
        assertThat(effects).containsExactly(new SendState(SessionState.THINKING), new RequestReply(0, 0, false));
    }

    @Test
    void aRejectedStartSendsTheErrorAndStaysReady() {
        on(new StartRejected("DAILY_LIMIT", false, "No interviews left"));
        assertThat(model.state()).isEqualTo(SessionState.READY);
        assertThat(effects).containsExactly(new SendError("DAILY_LIMIT", false, "No interviews left"));
    }

    @Test
    void endingBeforeTheStartCountsNothing() {
        on(new EndRequested());
        assertThat(model.state()).isEqualTo(SessionState.ENDED);
        assertThat(effects).containsExactly(new SendState(SessionState.ENDED), new End(EndReason.CANDIDATE, false));
    }

    @Test
    void theGreetingIsQuestionZeroEvenIfItSaysNextQuestion() {
        on(new StartSucceeded());
        on(new ReplyCompleted(0, "Hello. First question?", InterviewControl.NEXT_QUESTION));
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
        assertThat(model.questionIndex()).isZero();
        assertThat(effects).containsExactly(
                new CompleteReply(0, "Hello. First question?", 0, InterviewControl.NEXT_QUESTION),
                new SendState(SessionState.INTERVIEWER_SPEAKING),
                new StartWatchdog(1, 110L * "Hello. First question?".length() + 5_000));
    }

    @Test
    void anAnswerIsSavedThenTheReplyIsRequested() {
        toListening();
        SpeechTiming timing = new SpeechTiming(800, 2_000, null);
        on(new CandidateAnswered("  I build APIs.  ", timing));
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
        assertThat(effects).containsExactly(new SaveCandidateTurn(1, "I build APIs.", 0, timing),
                new SendState(SessionState.THINKING), new RequestReply(2, 0, false));
    }

    @Test
    void emptyOrTooLongAnswersAreRejected() {
        toListening();
        on(new CandidateAnswered("   "));
        assertThat(effects).singleElement().isInstanceOf(SendError.class);
        on(new CandidateAnswered("x".repeat(4_001)));
        assertThat(effects).singleElement().isInstanceOf(SendError.class);
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
    }

    @Test
    void nextQuestionMovesTheIndexAndFollowUpKeepsIt() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyCompleted(2, "Why?", InterviewControl.FOLLOW_UP));
        assertThat(model.questionIndex()).isZero();
        on(new PlaybackFinished(2));
        on(new CandidateAnswered("Because"));
        on(new ReplyCompleted(4, "Next topic?", InterviewControl.NEXT_QUESTION));
        assertThat(model.questionIndex()).isEqualTo(1);
        assertThat(effects.get(0)).isEqualTo(new CompleteReply(4, "Next topic?", 1, InterviewControl.NEXT_QUESTION));
    }

    @Test
    void aReplyFromAnOldCallIsIgnored() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyCompleted(99, "stale", InterviewControl.FOLLOW_UP));
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
        assertThat(effects).isEmpty();
    }

    @Test
    void aFailedReplyGoesBackToListeningAndCanBeRetriedWithoutANewTurn() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyFailed(2, "", false));
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
        assertThat(effects).containsExactly(new AbandonReply(2, "", 0),
                new SendError("LLM_UNAVAILABLE", true, "The interviewer could not answer just now. Try again."),
                new SendState(SessionState.LISTENING));

        on(new ReplyRetryRequested());
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
        assertThat(effects).containsExactly(new SendState(SessionState.THINKING), new RequestReply(3, 0, false));
    }

    @Test
    void retryIsOnlyAllowedAfterAFailure() {
        toListening();
        on(new ReplyRetryRequested());
        assertThat(effects).singleElement().isInstanceOf(SendError.class);
    }

    @Test
    void textStreamedBeforeAFailureBecomesTheLastInterviewerTurn() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyFailed(2, "Interesting. Tell me ", false));
        assertThat(effects.get(0)).isEqualTo(new AbandonReply(2, "Interesting. Tell me", 0));
        assertThat(model.lastInterviewer().turnId()).isEqualTo(2);
    }

    @Test
    void anEmptyReplyCountsAsFailedUnlessItIsTheGoodbye() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyCompleted(2, " ", InterviewControl.FOLLOW_UP));
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
        assertThat(model.replyFailed()).isTrue();

        on(new ReplyRetryRequested());
        on(new ReplyCompleted(3, "", InterviewControl.END));
        assertThat(model.state()).isEqualTo(SessionState.ENDED);
        assertThat(effects).contains(new End(EndReason.INTERVIEWER, true));
    }

    @Test
    void theGoodbyeEndsTheInterviewOnceSpoken() {
        toListening();
        on(new CandidateAnswered("No questions."));
        on(new ReplyCompleted(2, "Thank you, goodbye.", InterviewControl.END));
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
        on(new PlaybackFinished(2));
        assertThat(model.state()).isEqualTo(SessionState.ENDED);
        assertThat(effects).containsExactly(new SendState(SessionState.ENDED), new End(EndReason.INTERVIEWER, true));
    }

    @Test
    void theWatchdogStandsInForAMissingPlaybackFinishedButAnOldOneIsIgnored() {
        on(new StartSucceeded());
        on(new ReplyCompleted(0, "Hello?", InterviewControl.FOLLOW_UP));
        on(new WatchdogFired(0));
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
        on(new WatchdogFired(1));
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
    }

    @Test
    void playbackOfAnOlderTurnIsIgnoredWithoutAnError() {
        on(new StartSucceeded());
        on(new ReplyCompleted(0, "Hello?", InterviewControl.FOLLOW_UP));
        on(new PlaybackFinished(7));
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
        assertThat(effects).isEmpty();
    }

    @Test
    void playbackFinishedAfterTheWatchdogIsIgnoredWithoutAnError() {
        on(new StartSucceeded());
        on(new ReplyCompleted(0, "Hello?", InterviewControl.FOLLOW_UP));
        on(new WatchdogFired(1));
        on(new PlaybackFinished(0));
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
        assertThat(effects).isEmpty();
    }

    @Test
    void playbackFinishedAfterAFailedReplyDoesNotHideItsError() {
        toListening();
        on(new CandidateAnswered("My answer"));
        on(new ReplyFailed(2, "Interesting. Tell me", false));
        on(new PlaybackFinished(2));
        assertThat(effects).isEmpty();
        on(new ReplyRetryRequested());
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
        on(new PlaybackFinished(2));
        assertThat(effects).isEmpty();
    }

    @Test
    void repeatSendsTheLastTurnAgainWithANewWatchdog() {
        toListening();
        on(new RepeatRequested());
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
        assertThat(effects).containsExactly(
                new ReplayInterviewerTurn(0, "Hello. Tell me about yourself?", InterviewControl.NEXT_QUESTION),
                new SendState(SessionState.INTERVIEWER_SPEAKING),
                new StartWatchdog(2, 110L * "Hello. Tell me about yourself?".length() + 5_000));
        on(new WatchdogFired(1)); // the first delivery's watchdog
        assertThat(model.state()).isEqualTo(SessionState.INTERVIEWER_SPEAKING);
    }

    @Test
    void pauseAndResumeStopAndRestartTheClock() {
        toListening();
        on(new PauseRequested());
        assertThat(effects).containsExactly(new PauseClock(), new SendState(SessionState.PAUSED));
        on(new CandidateAnswered("while paused"));
        assertThat(effects).singleElement().isInstanceOf(SendError.class);
        on(new ResumeRequested());
        assertThat(model.state()).isEqualTo(SessionState.LISTENING);
        assertThat(effects).containsExactly(new ResumeClock(), new SendState(SessionState.LISTENING));
    }

    @Test
    void pausingDuringTheGoodbyeEndsOnResume() {
        toListening();
        on(new CandidateAnswered("No questions."));
        on(new ReplyCompleted(2, "Goodbye.", InterviewControl.END));
        on(new PauseRequested());
        on(new ResumeRequested());
        assertThat(effects).contains(new End(EndReason.INTERVIEWER, true));
    }

    @Test
    void pauseIsNotAllowedWhileThinking() {
        on(new StartSucceeded());
        on(new PauseRequested());
        assertThat(effects).singleElement().isInstanceOf(SendError.class);
        assertThat(model.state()).isEqualTo(SessionState.THINKING);
    }

    @Test
    void aLongPauseAbandonsTheInterview() {
        toListening();
        on(new PauseRequested());
        on(new PauseTimedOut());
        assertThat(effects).contains(new End(EndReason.ABANDONED, true));
    }

    @Test
    void endingWhileThinkingCancelsTheReplyAndKeepsWhatWasSaid() {
        on(new StartSucceeded());
        on(new EndRequested());
        assertThat(effects).containsExactly(new CancelReply(true, 0), new SendState(SessionState.ENDED),
                new End(EndReason.CANDIDATE, true));
    }

    @Test
    void theHardStopEndsAStartedInterviewInAnyState() {
        toListening();
        on(new HardStopReached());
        assertThat(effects).contains(new End(EndReason.TIME_LIMIT, true));
    }

    @Test
    void aLateHardStopBeforeTheStartIsIgnored() {
        on(new HardStopReached());
        assertThat(model.state()).isEqualTo(SessionState.READY);
    }

    @Test
    void theSoftWrapUpIsPassedToTheNextReply() {
        toListening();
        on(new SoftWrapUpReached());
        assertThat(effects).isEmpty();
        on(new CandidateAnswered("Answer"));
        assertThat(effects).contains(new RequestReply(2, 0, true));
    }

    @Test
    void theInterviewerStartingTheWrapUpSetsTheFlag() {
        toListening();
        on(new CandidateAnswered("Answer"));
        on(new ReplyCompleted(2, "Any questions for me?", InterviewControl.WRAP_UP));
        assertThat(model.wrapUp()).isTrue();
    }

    @Test
    void anExpiredResumeWindowAbandons() {
        toListening();
        on(new ResumeWindowExpired());
        assertThat(effects).contains(new End(EndReason.ABANDONED, true));
    }

    @Test
    void endedAcceptsNothing() {
        on(new EndRequested());
        on(new CandidateAnswered("hello"));
        assertThat(effects).isEmpty();
        on(new StartRequested());
        assertThat(effects).isEmpty();
    }

    @Test
    void clientMessagesInTheWrongStateGetAProtocolError() {
        on(new CandidateAnswered("too early"));
        assertThat(effects).containsExactly(
                new SendError("PROTOCOL", false, "turn.final is not allowed in state READY"));
    }
}
