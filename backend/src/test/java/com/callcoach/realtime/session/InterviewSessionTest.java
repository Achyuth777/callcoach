package com.callcoach.realtime.session;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.callcoach.ai.llm.Cancellable;
import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.ai.llm.LlmProperties;
import com.callcoach.ai.llm.LlmRequest;
import com.callcoach.ai.llm.LlmResult;
import com.callcoach.ai.llm.ReplyListener;
import com.callcoach.ai.prompt.InterviewerPrompts;
import com.callcoach.interview.domain.DailyLimitReachedException;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.Persona;
import com.callcoach.realtime.RealtimeProperties;
import com.callcoach.realtime.plan.QuestionPlan;
import com.callcoach.realtime.plan.QuestionPlanner;
import com.callcoach.realtime.protocol.ServerMessage;
import com.callcoach.realtime.session.SessionEvent.CandidateAnswered;
import com.callcoach.realtime.session.SessionEvent.EndRequested;
import com.callcoach.realtime.session.SessionEvent.PauseRequested;
import com.callcoach.realtime.session.SessionEvent.PlaybackFinished;
import com.callcoach.realtime.session.SessionEvent.ReplyRetryRequested;
import com.callcoach.realtime.session.SessionEvent.ResumeRequested;
import com.callcoach.realtime.session.SessionEvent.StartRequested;
import com.callcoach.usage.LlmBudgetExhaustedException;

/**
 * The actor end to end with a scripted LLM, an in-memory store and virtual time. The mailbox runs on the test
 * thread, so every step is deterministic.
 */
class InterviewSessionTest {

    private static final RealtimeProperties PROPS = new RealtimeProperties(List.of("http://localhost:5173"), 10, 1,
            Duration.ofMinutes(2), Duration.ofMinutes(10), Duration.ofMinutes(2), Duration.ofMinutes(2),
            Duration.ofSeconds(15), Duration.ofSeconds(60), Duration.ofSeconds(15), Duration.ofMinutes(3));

    private final ManualScheduler scheduler = new ManualScheduler();
    private final ScriptedLlm llm = new ScriptedLlm();
    private final MemoryStore store = new MemoryStore();
    private final List<InterviewSession> ended = new ArrayList<>();
    private final SessionSpec spec = new SessionSpec(UUID.randomUUID(), UUID.randomUUID(), InterviewType.BEHAVIOURAL,
            "Backend engineer", Seniority.MID, Difficulty.STANDARD, 10,
            new Persona("alex", "Alex", "friendly", "Warm.", List.of(), "alex"));
    private InterviewSession session;
    private Recorder client;

    @BeforeEach
    void open() {
        SessionDependencies deps = new SessionDependencies(llm, new LlmProperties("fake", 400, 0.7),
                new InterviewerPrompts(), new QuestionPlanner(), store, scheduler, PROPS);
        session = new InterviewSession(spec, deps, new SerialExecutor(Runnable::run), ended::add);
        client = new Recorder();
        session.attach(client);
    }

    @Test
    void aWholeShortInterview() {
        assertThat(client.types()).containsExactly("session.snapshot");

        session.receive(new StartRequested());
        assertThat(store.started).isTrue();
        assertThat(store.plan.topics().get(0)).startsWith("A project or achievement");
        assertThat(llm.lastRequest.systemPrompt()).contains("You are Alex").contains("\"Backend engineer\"");
        assertThat(llm.lastRequest.messages()).hasSize(1); // the opening instruction

        llm.stream("Hi, I'm Alex. ", "Tell me about a project you're proud of?\n<<next_", "question>>");
        assertThat(client.texts("0")).isEqualTo("Hi, I'm Alex. Tell me about a project you're proud of?\n");
        assertThat(client.last()).isEqualTo(new ServerMessage.State("INTERVIEWER_SPEAKING"));
        assertThat(client.all).contains(new ServerMessage.InterviewerTextEnd("0", "next_question"));

        session.receive(new PlaybackFinished(0));
        session.receive(new CandidateAnswered("I rebuilt our billing service."));
        assertThat(client.all).contains(new ServerMessage.TranscriptFinal("1", "I rebuilt our billing service."));
        assertThat(llm.lastRequest.messages()).extracting(LlmRequest.Message::text)
                .containsExactly(new InterviewerPrompts().openingMessage(),
                        "Hi, I'm Alex. Tell me about a project you're proud of?", "I rebuilt our billing service.");

        llm.stream("Thank you for your time, goodbye. <<end>>");
        session.receive(new PlaybackFinished(2));

        assertThat(client.last()).isEqualTo(new ServerMessage.SessionEnded("INTERVIEWER"));
        assertThat(client.closedWith).isEqualTo(SessionOutput.CLOSE_NORMAL);
        assertThat(store.outcome).isEqualTo(InterviewStatus.COMPLETED);
        assertThat(store.turns).extracting(SessionTurn::turnId, SessionTurn::speaker, SessionTurn::questionIndex)
                .containsExactly(
                        org.assertj.core.groups.Tuple.tuple(0, LlmRequest.Speaker.INTERVIEWER, 0),
                        org.assertj.core.groups.Tuple.tuple(1, LlmRequest.Speaker.CANDIDATE, 0),
                        org.assertj.core.groups.Tuple.tuple(2, LlmRequest.Speaker.INTERVIEWER, 0));
        assertThat(store.turns.get(2).text()).isEqualTo("Thank you for your time, goodbye.");
        assertThat(store.llmRequests).isEqualTo(2);
        assertThat(ended).containsExactly(session);
        assertThat(scheduler.pending()).isZero();
    }

    @Test
    void theDailyLimitIsReportedAndNothingStarts() {
        store.rejectStart = true;
        session.receive(new StartRequested());

        assertThat(client.last()).isEqualTo(new ServerMessage.Error("DAILY_LIMIT", false,
                "You have used all of today's interviews. They reset at midnight Pacific time."));
        assertThat(session.state()).isEqualTo(SessionState.READY);
        assertThat(llm.calls).isZero();
    }

    @Test
    void anUnconfiguredLlmIsReportedBeforeAnythingIsCounted() {
        llm.available = false;
        session.receive(new StartRequested());

        assertThat(client.last()).isInstanceOfSatisfying(ServerMessage.Error.class,
                e -> assertThat(e.code()).isEqualTo("LLM_UNAVAILABLE"));
        assertThat(store.started).isFalse();
    }

    @Test
    void aFailedReplyCanBeRetriedAndTheAnswerIsSavedOnce() {
        startAndListen();
        session.receive(new CandidateAnswered("My answer"));
        llm.fail("");

        assertThat(client.all).contains(new ServerMessage.State("LISTENING"));
        assertThat(client.all).anySatisfy(m -> assertThat(m).isEqualTo(new ServerMessage.Error("LLM_UNAVAILABLE",
                true, "The interviewer could not answer just now. Try again.")));
        session.receive(new ReplyRetryRequested());
        llm.stream("Good. Why? <<follow_up>>");

        assertThat(store.turns).filteredOn(t -> t.speaker() == LlmRequest.Speaker.CANDIDATE).hasSize(1);
        assertThat(store.turns.get(store.turns.size() - 1).turnId()).isEqualTo(3);
        assertThat(store.llmRequests).isEqualTo(3); // greeting, failed call (1 attempt), retry
    }

    @Test
    void aUsedUpDailyQuotaIsReportedAsFinalAndStopsNewInterviews() {
        startAndListen();
        session.receive(new CandidateAnswered("My answer"));
        llm.listener.onError(new LlmFailure(LlmFailure.DAILY_QUOTA, 2, ""));

        assertThat(store.quotaUsedUp).isTrue();
        assertThat(client.all).anySatisfy(m -> assertThat(m)
                .isInstanceOfSatisfying(ServerMessage.Error.class, e -> {
                    assertThat(e.code()).isEqualTo("DAILY_LIMIT");
                    assertThat(e.retryable()).isFalse();
                }));
        assertThat(session.state()).isEqualTo(SessionState.LISTENING);
        assertThat(store.turns).filteredOn(t -> t.speaker() == LlmRequest.Speaker.CANDIDATE).hasSize(1);
    }

    @Test
    void withoutRoomInTheSharedQuotaNothingStarts() {
        store.noBudget = true;
        session.receive(new StartRequested());

        assertThat(client.last()).isInstanceOfSatisfying(ServerMessage.Error.class, e -> {
            assertThat(e.code()).isEqualTo("DAILY_LIMIT");
            assertThat(e.message()).contains("free AI quota");
        });
        assertThat(session.state()).isEqualTo(SessionState.READY);
        assertThat(llm.calls).isZero();
    }

    @Test
    void textSentBeforeAFailureIsSavedAndTheRetryAsksTheModelToContinue() {
        startAndListen();
        session.receive(new CandidateAnswered("My answer"));
        llm.fail("Interesting. Tell me ");

        assertThat(client.all).contains(new ServerMessage.InterviewerTextEnd("2", "follow_up"));
        assertThat(store.turns.get(store.turns.size() - 1).text()).isEqualTo("Interesting. Tell me");
        session.receive(new ReplyRetryRequested());
        assertThat(llm.lastRequest.messages().get(llm.lastRequest.messages().size() - 1).text())
                .isEqualTo(new InterviewerPrompts().continueMessage());
    }

    @Test
    void lateCallbacksFromACancelledReplyAreIgnored() {
        session.receive(new StartRequested());
        ReplyListener cancelled = llm.listener;
        session.receive(new EndRequested());
        int before = client.all.size();

        cancelled.onDelta("ghost text");
        cancelled.onComplete(new LlmResult("FAKE", "m", 1, 0, 0, 0, 0));

        assertThat(client.all).hasSize(before);
        assertThat(llm.cancelled).isTrue();
        assertThat(store.outcome).isEqualTo(InterviewStatus.COMPLETED);
    }

    @Test
    void endingWhileTheInterviewerSpeaksSavesTheTextAlreadySent() {
        session.receive(new StartRequested());
        llm.listener.onDelta("Hello there. ");
        session.receive(new EndRequested());

        assertThat(store.turns).singleElement().satisfies(t -> assertThat(t.text()).isEqualTo("Hello there."));
        assertThat(client.last()).isEqualTo(new ServerMessage.SessionEnded("CANDIDATE"));
    }

    @Test
    void theHardStopEndsTheInterviewAfterThePlannedTimePlusTwoMinutes() {
        startAndListen();
        scheduler.advance(Duration.ofMinutes(11).plusSeconds(59));
        assertThat(session.isEnded()).isFalse();
        scheduler.advance(Duration.ofSeconds(1));

        assertThat(client.last()).isEqualTo(new ServerMessage.SessionEnded("TIME_LIMIT"));
        assertThat(store.activeSeconds).isEqualTo(720);
    }

    @Test
    void theSoftWrapUpReachesThePrompt() {
        startAndListen();
        scheduler.advance(Duration.ofMinutes(8));
        session.receive(new CandidateAnswered("My answer"));

        assertThat(llm.lastRequest.systemPrompt()).contains("time to wrap up").contains("about 2 minutes");
    }

    @Test
    void pausedTimeDoesNotCountAndTheTimerStops() {
        startAndListen();
        scheduler.advance(Duration.ofMinutes(1));
        session.receive(new PauseRequested());
        long timers = client.count("timer");
        scheduler.advance(Duration.ofMinutes(9));
        assertThat(client.count("timer")).isEqualTo(timers);
        session.receive(new ResumeRequested());
        scheduler.advance(Duration.ofSeconds(15));

        assertThat(client.last()).isEqualTo(new ServerMessage.Timer(75, 525));
    }

    @Test
    void theHeartbeatKeepsGoingWhilePausedAndStopsAtTheEnd() {
        startAndListen();
        session.receive(new PauseRequested());
        scheduler.advance(Duration.ofMinutes(5));
        assertThat(store.heartbeats).isEqualTo(20);
        session.receive(new EndRequested());
        scheduler.advance(Duration.ofMinutes(1));
        assertThat(store.heartbeats).isEqualTo(20);
    }

    @Test
    void aTenMinutePauseAbandonsTheInterview() {
        startAndListen();
        session.receive(new PauseRequested());
        scheduler.advance(Duration.ofMinutes(10));

        assertThat(client.last()).isEqualTo(new ServerMessage.SessionEnded("ABANDONED"));
        assertThat(store.outcome).isEqualTo(InterviewStatus.ABANDONED);
    }

    @Test
    void aDroppedConnectionCanResumeWithinTwoMinutesAndGetsASnapshot() {
        startAndListen();
        session.detach(client);
        scheduler.advance(Duration.ofSeconds(90));
        Recorder again = new Recorder();
        session.attach(again);
        scheduler.advance(Duration.ofMinutes(1));

        assertThat(session.isEnded()).isFalse();
        assertThat(again.all.get(0)).isInstanceOfSatisfying(ServerMessage.Snapshot.class, s -> {
            assertThat(s.state()).isEqualTo("LISTENING");
            assertThat(s.turns()).extracting(ServerMessage.SnapshotTurn::turnId).containsExactly("0");
            assertThat(s.elapsedSeconds()).isEqualTo(90);
        });
    }

    @Test
    void reconnectingWhileAReplyStreamsGetsWhatWasSentSoFar() {
        startAndListen();
        session.receive(new CandidateAnswered("My answer"));
        llm.listener.onDelta("Tell me ");
        session.detach(client);
        llm.listener.onDelta("about a project ");
        Recorder again = new Recorder();
        session.attach(again);
        llm.stream("you are proud of. <<follow_up>>");

        assertThat(again.all.get(0)).isInstanceOfSatisfying(ServerMessage.Snapshot.class, s -> {
            assertThat(s.state()).isEqualTo("THINKING");
            assertThat(s.turns()).last()
                    .isEqualTo(new ServerMessage.SnapshotTurn("2", "INTERVIEWER", "Tell me about a project ", true));
        });
        assertThat(again.texts("2")).isEqualTo("you are proud of. ");
        assertThat(store.turns.get(store.turns.size() - 1).text())
                .isEqualTo("Tell me about a project you are proud of.");
    }

    @Test
    void withoutReconnectingTheSessionIsAbandonedAfterTwoMinutes() {
        startAndListen();
        session.detach(client);
        scheduler.advance(Duration.ofMinutes(2));

        assertThat(session.isEnded()).isTrue();
        assertThat(store.outcome).isEqualTo(InterviewStatus.ABANDONED);
    }

    @Test
    void aNewConnectionReplacesTheOldOne() {
        Recorder second = new Recorder();
        session.attach(second);
        session.detach(client); // the old socket's close arrives late: ignored

        assertThat(client.closedWith).isEqualTo(SessionOutput.CLOSE_REPLACED);
        assertThat(scheduler.pending()).isZero();
        session.receive(new StartRequested());
        assertThat(second.types()).contains("state");
    }

    @Test
    void anUnexpectedErrorEndsTheSessionAsFailed() {
        startAndListen();
        store.failSaves = true;
        session.receive(new CandidateAnswered("My answer"));

        assertThat(client.all).contains(new ServerMessage.Error("INTERNAL", true, "Something went wrong on our side."));
        assertThat(client.last()).isEqualTo(new ServerMessage.SessionEnded("FAILED"));
        assertThat(store.outcome).isEqualTo(InterviewStatus.FAILED);
    }

    private void startAndListen() {
        session.receive(new StartRequested());
        llm.stream("Hello. Tell me about a project? <<next_question>>");
        session.receive(new PlaybackFinished(0));
        assertThat(session.state()).isEqualTo(SessionState.LISTENING);
    }

    /** An LLM the test drives by hand. */
    private static final class ScriptedLlm implements InterviewerLlm {
        LlmRequest lastRequest;
        ReplyListener listener;
        int calls;
        boolean available = true;
        boolean cancelled;

        @Override
        public Cancellable streamReply(LlmRequest request, ReplyListener l) {
            calls++;
            lastRequest = request;
            listener = l;
            return () -> cancelled = true;
        }

        void stream(String... deltas) {
            for (String delta : deltas) {
                listener.onDelta(delta);
            }
            listener.onComplete(new LlmResult("FAKE", "scripted", 1, 10, 5, 1, 2));
        }

        void fail(String partial) {
            if (!partial.isEmpty()) {
                listener.onDelta(partial);
            }
            listener.onError(new LlmFailure("HTTP_503", 1, partial));
        }

        @Override
        public String provider() {
            return "FAKE";
        }

        @Override
        public String primaryModel() {
            return "scripted";
        }

        @Override
        public boolean available() {
            return available;
        }
    }

    private static final class MemoryStore implements SessionStore {
        boolean started;
        boolean rejectStart;
        boolean noBudget;
        boolean quotaUsedUp;
        boolean failSaves;
        QuestionPlan plan;
        final List<SessionTurn> turns = new ArrayList<>();
        int llmRequests;
        InterviewStatus outcome;
        long activeSeconds;
        int heartbeats;

        @Override
        public void start(SessionSpec spec, String promptVersion, String llmModel, QuestionPlan plan) {
            if (rejectStart) {
                throw new DailyLimitReachedException(3, 60);
            }
            if (noBudget) {
                throw new LlmBudgetExhaustedException();
            }
            started = true;
            this.plan = plan;
        }

        @Override
        public void saveTurn(UUID interviewId, SessionTurn turn) {
            if (failSaves) {
                throw new IllegalStateException("database down");
            }
            turns.add(turn);
        }

        @Override
        public void recordLlmUsage(SessionSpec spec, String provider, int requests, long in, long out) {
            llmRequests += requests;
        }

        @Override
        public void llmQuotaUsedUp() {
            quotaUsedUp = true;
        }

        @Override
        public void heartbeat(UUID interviewId) {
            heartbeats++;
        }

        @Override
        public void end(UUID interviewId, InterviewStatus status, long seconds) {
            outcome = status;
            activeSeconds = seconds;
        }
    }

    private static final class Recorder implements SessionOutput {
        final List<ServerMessage> all = new ArrayList<>();
        Integer closedWith;

        @Override
        public void send(ServerMessage message) {
            all.add(message);
        }

        @Override
        public void close(int code, String reason) {
            closedWith = code;
        }

        List<String> types() {
            return all.stream().map(ServerMessage::type).toList();
        }

        long count(String type) {
            return types().stream().filter(type::equals).count();
        }

        ServerMessage last() {
            return all.get(all.size() - 1);
        }

        String texts(String turnId) {
            StringBuilder text = new StringBuilder();
            all.stream().filter(m -> m instanceof ServerMessage.InterviewerText t && t.turnId().equals(turnId))
                    .forEach(m -> text.append(((ServerMessage.InterviewerText) m).delta()));
            return text.toString();
        }
    }
}
