package com.callcoach.realtime.session;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.function.BooleanSupplier;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import com.callcoach.common.config.ConsentProperties;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.PersonaCatalog;
import com.callcoach.realtime.protocol.ServerMessage;
import com.callcoach.realtime.session.SessionEvent.CandidateAnswered;
import com.callcoach.realtime.session.SessionEvent.EndRequested;
import com.callcoach.realtime.session.SessionEvent.PlaybackFinished;
import com.callcoach.realtime.session.SessionEvent.StartRequested;
import com.callcoach.support.TestBrowser;
import com.jayway.jsonpath.JsonPath;

/** A live session on real threads with the fake LLM and PostgreSQL: what slice 4.5 will put behind the WebSocket. */
@SpringBootTest(properties = "callcoach.llm.provider=fake")
@AutoConfigureMockMvc
class LiveSessionIT {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private SessionRegistry registry;
    @Autowired private PersonaCatalog personas;

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void anInterviewRunsAndIsSavedWithItsTurnsPlanAndUsage() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        UUID userId = jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email);
        String body = browser.mutate(post("/api/v1/interviews"), """
                        {"type":"HR","targetRole":"Product Manager","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":10,"personaKey":"alex"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        UUID interviewId = UUID.fromString(JsonPath.read(body, "$.id"));

        InterviewSession session = registry.open(new SessionSpec(interviewId, userId, InterviewType.HR,
                "Product Manager", Seniority.MID, Difficulty.STANDARD, 10, personas.find("alex").orElseThrow()));
        Client client = new Client();
        session.attach(client);

        session.receive(new StartRequested());
        await(() -> session.state() == SessionState.INTERVIEWER_SPEAKING);
        session.receive(new PlaybackFinished(0));
        await(() -> session.state() == SessionState.LISTENING);
        session.receive(new CandidateAnswered("I have led two product launches.",
                new SpeechTiming(700, 3_000, 1)));
        await(() -> session.state() == SessionState.INTERVIEWER_SPEAKING);
        session.receive(new EndRequested());
        await(session::isEnded);
        await(() -> client.closed);

        assertThat(client.messages).last().isEqualTo(new ServerMessage.SessionEnded("CANDIDATE"));
        assertThat(client.text("0")).startsWith("Hello, this is a placeholder interviewer").doesNotContain("<<");
        assertThat(registry.find(interviewId)).isEmpty();

        Map<String, Object> row = jdbc.queryForMap(
                "SELECT status, prompt_version, llm_model, question_plan::text AS plan, started_at, ended_at "
                        + "FROM interviews WHERE id = ?", interviewId);
        assertThat(row.get("status")).isEqualTo("COMPLETED");
        assertThat(row.get("prompt_version")).isEqualTo("interviewer-v1");
        assertThat(row.get("llm_model")).isEqualTo("fake");
        assertThat((String) row.get("plan")).contains("\"version\": 1").contains("background");
        assertThat(row.get("ended_at")).isNotNull();

        assertThat(jdbc.queryForObject("SELECT status FROM evaluations WHERE interview_id = ?", String.class,
                interviewId)).isEqualTo("PENDING");

        List<Map<String, Object>> turns = jdbc.queryForList(
                "SELECT seq, speaker, text, question_index FROM interview_turns WHERE interview_id = ? ORDER BY seq",
                interviewId);
        assertThat(turns).extracting(t -> t.get("seq")).containsExactly(0, 1, 2);
        assertThat(turns).extracting(t -> t.get("speaker")).containsExactly("INTERVIEWER", "CANDIDATE", "INTERVIEWER");
        assertThat(turns.get(1).get("text")).isEqualTo("I have led two product launches.");

        assertThat(jdbc.queryForMap("SELECT start_delay_ms, duration_ms, long_pauses FROM interview_turns "
                + "WHERE interview_id = ? AND seq = 1", interviewId))
                .containsEntry("start_delay_ms", 700).containsEntry("duration_ms", 3_000).containsEntry("long_pauses", 1);

        assertThat(jdbc.queryForObject("SELECT sum(quantity) FROM usage_events WHERE interview_id = ? AND unit = ?",
                Long.class, interviewId, "INTERVIEW_STARTS")).isEqualTo(1);
        assertThat(jdbc.queryForObject("SELECT sum(quantity) FROM usage_events WHERE interview_id = ? AND unit = ?",
                Long.class, interviewId, "REQUESTS")).isEqualTo(2);
    }

    private static void await(BooleanSupplier condition) throws InterruptedException {
        long deadline = System.currentTimeMillis() + 10_000;
        while (!condition.getAsBoolean()) {
            assertThat(System.currentTimeMillis()).as("condition met within 10 s").isLessThan(deadline);
            Thread.sleep(20);
        }
    }

    private static final class Client implements SessionOutput {
        final List<ServerMessage> messages = new CopyOnWriteArrayList<>();
        volatile boolean closed;

        @Override
        public void send(ServerMessage message) {
            messages.add(message);
        }

        @Override
        public void close(int code, String reason) {
            closed = true;
        }

        String text(String turnId) {
            StringBuilder text = new StringBuilder();
            for (ServerMessage m : messages) {
                if (m instanceof ServerMessage.InterviewerText t && t.turnId().equals(turnId)) {
                    text.append(t.delta());
                }
            }
            return text.toString();
        }
    }
}
