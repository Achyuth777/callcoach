package com.callcoach.realtime.ws;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.net.URI;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.WebSocketSession;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.handler.TextWebSocketHandler;

import com.callcoach.common.config.ConsentProperties;
import com.callcoach.realtime.session.SessionRegistry;
import com.callcoach.support.TestBrowser;
import com.jayway.jsonpath.JsonPath;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** The live socket over a real port: handshake checks and a short interview with the fake LLM. */
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
        properties = "callcoach.llm.provider=fake")
@AutoConfigureMockMvc
class LiveSocketIT {

    private static final String ORIGIN = "http://localhost:5173";
    private static final JsonMapper JSON = JsonMapper.builder().build();

    @LocalServerPort private int port;
    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private SessionRegistry registry;

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void aShortInterviewOverTheSocket() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        String id = createInterview(browser);
        Client client = connect(browser.sessionId(), ORIGIN, id);

        JsonNode snapshot = client.next("session.snapshot");
        assertThat(snapshot.path("state").asString()).isEqualTo("READY");
        assertThat(snapshot.path("remainingSeconds").asLong()).isEqualTo(600);

        client.send("{\"type\":\"ping\"}");
        client.next("pong");
        client.send("{\"type\":\"session.start\",\"voiceMode\":\"typed\"}");
        assertThat(client.next("state").path("value").asString()).isEqualTo("THINKING");
        JsonNode end = client.next("interviewer.text_end");
        assertThat(end.path("turnId").asString()).isEqualTo("0");
        assertThat(end.path("control").asString()).isEqualTo("next_question");
        assertThat(client.text("0")).startsWith("Hello, this is a placeholder").doesNotContain("<<");
        assertThat(client.next("state").path("value").asString()).isEqualTo("INTERVIEWER_SPEAKING");

        client.send("{\"type\":\"playback.finished\",\"turnId\":\"0\"}");
        assertThat(client.next("state").path("value").asString()).isEqualTo("LISTENING");
        client.send("{\"type\":\"answer.text\",\"text\":\"I like building things.\"}");
        assertThat(client.next("transcript.final").path("text").asString()).isEqualTo("I like building things.");
        client.next("interviewer.text_end");
        client.send("{\"type\":\"session.end\"}");
        assertThat(client.next("session.ended").path("reason").asString()).isEqualTo("CANDIDATE");
        assertThat(client.awaitClose().getCode()).isEqualTo(1000);

        assertThat(jdbc.queryForObject("SELECT status FROM interviews WHERE id = ?::uuid", String.class, id))
                .isEqualTo("COMPLETED");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM interview_turns WHERE interview_id = ?::uuid",
                Integer.class, id)).isEqualTo(3);
    }

    @Test
    void badMessagesGetAProtocolErrorAndTheSocketStaysOpen() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        Client client = connect(browser.sessionId(), ORIGIN, createInterview(browser));
        client.next("session.snapshot");

        client.send("not json");
        assertThat(client.next("error").path("code").asString()).isEqualTo("PROTOCOL");
        client.send("{\"type\":\"turn.final\",\"text\":\"too early\"}");
        assertThat(client.next("error").path("message").asString()).contains("not allowed in state READY");
        client.send("{\"type\":\"ping\"}");
        client.next("pong");
        client.close();
    }

    @Test
    void theHandshakeRequiresASignedInOwnerAnAllowedOriginAndAStartableInterview() throws Exception {
        TestBrowser owner = new TestBrowser(mvc);
        owner.signUp(consent.currentVersion());
        String id = createInterview(owner);
        TestBrowser stranger = new TestBrowser(mvc);
        stranger.signUp(consent.currentVersion());

        assertRefused(null, ORIGIN, id, "401");
        assertRefused(owner.sessionId(), "https://evil.example", id, "403");
        assertRefused(stranger.sessionId(), ORIGIN, id, "404");
        assertRefused(owner.sessionId(), ORIGIN, UUID.randomUUID().toString(), "404");

        jdbc.update("UPDATE interviews SET status = 'IN_PROGRESS', started_at = now(), prompt_version = 'v1', "
                + "llm_model = 'm' WHERE id = ?::uuid", id); // live, but not on this server: cannot resume
        assertRefused(owner.sessionId(), ORIGIN, id, "409");
    }

    @Test
    void signingOutClosesTheSocketsOfThatSignInOnly() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        Client client = connect(browser.sessionId(), ORIGIN, createInterview(browser));
        client.next("session.snapshot");
        TestBrowser otherDevice = new TestBrowser(mvc);
        otherDevice.login(email, TestBrowser.PASSWORD);
        Client other = connect(otherDevice.sessionId(), ORIGIN, createInterview(otherDevice));
        other.next("session.snapshot");

        browser.mutate(post("/api/v1/auth/logout"), null).andExpect(status().isNoContent());

        assertThat(client.awaitClose().getCode()).isEqualTo(4002);
        other.send("{\"type\":\"ping\"}");
        other.next("pong");
        other.close();
    }

    @Test
    void deletingTheAccountStopsItsLiveInterview() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        String id = createInterview(browser);
        Client client = connect(browser.sessionId(), ORIGIN, id);
        client.send("{\"type\":\"session.start\",\"voiceMode\":\"typed\"}");
        client.next("interviewer.text_end");
        assertThat(registry.find(UUID.fromString(id))).isPresent();

        browser.mutate(delete("/api/v1/me"), null).andExpect(status().isNoContent());

        client.awaitClose();
        assertThat(registry.find(UUID.fromString(id))).isEmpty();
    }

    @Test
    void aTicketOpensTheSocketOnceWithoutACookie() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        String id = createInterview(browser);
        String other = createInterview(browser);
        String path = id + "/live?ticket=" + ticket(browser, id);

        Client client = open(null, ORIGIN, path);
        client.next("session.snapshot");
        client.close();

        assertThatThrownBy(() -> open(null, ORIGIN, path)).hasStackTraceContaining("[401]");
        String forThis = ticket(browser, id);
        assertThatThrownBy(() -> open(null, ORIGIN, other + "/live?ticket=" + forThis))
                .hasStackTraceContaining("[401]");
        String beforeSignOut = ticket(browser, id);
        browser.mutate(post("/api/v1/auth/logout"), null).andExpect(status().isNoContent());
        assertThatThrownBy(() -> open(null, ORIGIN, id + "/live?ticket=" + beforeSignOut))
                .hasStackTraceContaining("[401]");
    }

    @Test
    void someoneElsesInterviewGetsNoTicket() throws Exception {
        TestBrowser owner = new TestBrowser(mvc);
        owner.signUp(consent.currentVersion());
        String id = createInterview(owner);
        TestBrowser stranger = new TestBrowser(mvc);
        stranger.signUp(consent.currentVersion());

        stranger.mutate(post("/api/v1/interviews/" + id + "/live-ticket"), null).andExpect(status().isNotFound());
    }

    private static String ticket(TestBrowser browser, String id) throws Exception {
        String body = browser.mutate(post("/api/v1/interviews/" + id + "/live-ticket"), null)
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.ticket");
    }

    private void assertRefused(String sessionId, String origin, String id, String status) {
        assertThatThrownBy(() -> connect(sessionId, origin, id))
                .hasStackTraceContaining("[" + status + "]");
    }

    private Client connect(String sessionId, String origin, String interviewId) throws Exception {
        return open(sessionId, origin, interviewId + "/live");
    }

    private Client open(String sessionId, String origin, String path) throws Exception {
        WebSocketHttpHeaders headers = new WebSocketHttpHeaders();
        headers.add("Origin", origin);
        if (sessionId != null) {
            headers.add("Cookie", "SESSION=" + sessionId);
        }
        Client client = new Client();
        client.socket = new StandardWebSocketClient()
                .execute(client, headers, URI.create("ws://localhost:" + port + "/api/v1/interviews/" + path))
                .get(10, TimeUnit.SECONDS);
        return client;
    }

    private static String createInterview(TestBrowser browser) throws Exception {
        String body = browser.mutate(post("/api/v1/interviews"), """
                        {"type":"TECHNICAL","targetRole":"Backend Engineer","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":10,"personaKey":"priya"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }

    private static final class Client extends TextWebSocketHandler {
        final BlockingQueue<JsonNode> messages = new LinkedBlockingQueue<>();
        final StringBuilder seen = new StringBuilder();
        final java.util.List<JsonNode> all = new java.util.concurrent.CopyOnWriteArrayList<>();
        final java.util.concurrent.CompletableFuture<CloseStatus> closed = new java.util.concurrent.CompletableFuture<>();
        WebSocketSession socket;

        @Override
        protected void handleTextMessage(WebSocketSession session, TextMessage message) {
            JsonNode node = JSON.readTree(message.getPayload());
            all.add(node);
            messages.add(node);
        }

        @Override
        public void afterConnectionClosed(WebSocketSession session, CloseStatus status) {
            closed.complete(status);
        }

        /** The next message of this type, skipping others (timers, deltas). */
        JsonNode next(String type) throws InterruptedException {
            long deadline = System.currentTimeMillis() + 10_000;
            while (System.currentTimeMillis() < deadline) {
                JsonNode node = messages.poll(deadline - System.currentTimeMillis(), TimeUnit.MILLISECONDS);
                if (node != null && type.equals(node.path("type").asString())) {
                    return node;
                }
            }
            throw new AssertionError("No " + type + " message within 10 s; got " + all);
        }

        String text(String turnId) {
            StringBuilder text = new StringBuilder();
            for (JsonNode node : all) {
                if ("interviewer.text".equals(node.path("type").asString())
                        && turnId.equals(node.path("turnId").asString())) {
                    text.append(node.path("delta").asString());
                }
            }
            return text.toString();
        }

        void send(String frame) throws Exception {
            socket.sendMessage(new TextMessage(frame));
        }

        void close() throws Exception {
            socket.close();
        }

        CloseStatus awaitClose() throws Exception {
            return closed.get(10, TimeUnit.SECONDS);
        }
    }
}
