package com.callcoach.realtime.session;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.mock;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

import org.junit.jupiter.api.Test;

import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmProperties;
import com.callcoach.ai.prompt.InterviewerPrompts;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.Persona;
import com.callcoach.realtime.RealtimeProperties;
import com.callcoach.realtime.plan.QuestionPlanner;
import com.callcoach.realtime.session.SessionEvent.EndRequested;

class SessionRegistryTest {

    private final SessionRegistry registry = registry(2);

    private static SessionRegistry registry(int maxSessions) {
        RealtimeProperties props = new RealtimeProperties(List.of("http://localhost:5173"), maxSessions, 1,
                Duration.ofMinutes(2), Duration.ofMinutes(10), Duration.ofMinutes(2), Duration.ofMinutes(2),
                Duration.ofSeconds(15), Duration.ofSeconds(60), Duration.ofSeconds(15), Duration.ofMinutes(3));
        return new SessionRegistry(new InterviewSessionFactory(
            new SessionDependencies(mock(InterviewerLlm.class), new LlmProperties("fake", 400, 0.7),
                    new InterviewerPrompts(), new QuestionPlanner(), mock(SessionStore.class), new ManualScheduler(),
                    props), Runnable::run), props);
    }

    @Test
    void oneSessionPerInterviewAndAResumeGetsTheSameOne() {
        SessionSpec spec = spec();
        assertThat(registry.open(spec)).isSameAs(registry.open(spec));
        assertThat(registry.size()).isEqualTo(1);
    }

    @Test
    void newSessionsAreRefusedAtTheLimitButResumesAreNot() {
        SessionSpec first = spec();
        registry.open(first);
        registry.open(spec());

        assertThatThrownBy(() -> registry.open(spec())).isInstanceOf(ServerBusyException.class);
        assertThat(registry.open(first)).isNotNull();
    }

    @Test
    void anEndedSessionFreesItsPlace() {
        SessionSpec spec = spec();
        InterviewSession session = registry.open(spec);
        session.receive(new EndRequested());

        assertThat(registry.size()).isZero();
        assertThat(registry.find(spec.interviewId())).isEmpty();
        assertThat(registry.open(spec)).isNotSameAs(session);
    }

    @Test
    void oneUserCannotTakeEveryPlace() {
        SessionRegistry big = registry(50);
        UUID greedy = UUID.randomUUID();
        for (int i = 0; i < SessionRegistry.MAX_PER_USER; i++) {
            big.open(spec(greedy));
        }
        assertThat(big.canOpen(greedy, UUID.randomUUID())).isFalse();
        assertThatThrownBy(() -> big.open(spec(greedy))).isInstanceOf(ServerBusyException.class);
        assertThat(big.canOpen(UUID.randomUUID(), UUID.randomUUID())).isTrue();

        big.discardAll(greedy);
        assertThat(big.size()).isZero();
    }

    private static SessionSpec spec() {
        return spec(UUID.randomUUID());
    }

    private static SessionSpec spec(UUID userId) {
        return new SessionSpec(UUID.randomUUID(), userId, InterviewType.HR, "PM", Seniority.MID,
                Difficulty.STANDARD, 10, new Persona("alex", "Alex", "friendly", "Warm.", List.of(), "alex"));
    }
}
