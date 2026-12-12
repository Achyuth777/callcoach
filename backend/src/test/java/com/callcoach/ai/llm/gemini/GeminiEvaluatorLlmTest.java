package com.callcoach.ai.llm.gemini;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Runs the client against a local JDK HTTP server that plays Gemini: no network, no key, no quota. */
class GeminiEvaluatorLlmTest {

    private static final String OK = """
            {"candidates":[{"content":{"parts":[{"text":"thinking","thought":true},{"text":"{\\"a\\""},{"text":":1}"}]},
             "finishReason":"STOP"}],
             "usageMetadata":{"promptTokenCount":900,"candidatesTokenCount":300,"thoughtsTokenCount":50}}""";
    private static final EvaluatorRequest REQUEST =
            new EvaluatorRequest("system text", "transcript text", "{\"type\":\"object\"}", 4096, 0.0);

    private record Response(int status, String body, long delayMillis) {
    }

    private final Queue<Response> responses = new ConcurrentLinkedQueue<>();
    private final List<String> models = new CopyOnWriteArrayList<>();
    private final List<String> keys = new CopyOnWriteArrayList<>();
    private final List<String> bodies = new CopyOnWriteArrayList<>();
    private HttpServer server;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            models.add(exchange.getRequestURI().toString().replaceAll(".*/models/", ""));
            keys.add(exchange.getRequestHeaders().getFirst("x-goog-api-key"));
            bodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            Response next = responses.remove();
            try (exchange) {
                Thread.sleep(next.delayMillis());
                byte[] body = next.body().getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(next.status(), body.length == 0 ? -1 : body.length);
                exchange.getResponseBody().write(body);
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
            }
        });
        server.setExecutor(Executors.newCachedThreadPool());
        server.start();
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void returnsTheJsonAndCountsThinkingTokens() throws Exception {
        respond(200, OK);
        EvaluatorReply reply = client("test-key").evaluate(REQUEST);

        assertThat(reply).isEqualTo(new EvaluatorReply("{\"a\":1}", "primary", new EvaluatorUsage(1, 900, 350)));
        assertThat(models).containsExactly("primary:generateContent");
        assertThat(keys).containsExactly("test-key");
        JsonNode config = JsonMapper.builder().build().readTree(bodies.get(0)).path("generationConfig");
        assertThat(config.path("responseMimeType").asString()).isEqualTo("application/json");
        assertThat(config.path("responseJsonSchema").path("type").asString()).isEqualTo("object");
        assertThat(config.path("thinkingConfig").path("thinkingLevel").asString()).isEqualTo("medium");
        assertThat(config.path("maxOutputTokens").asInt()).isEqualTo(4096);
    }

    @Test
    void fallsBackWhenThePrimaryIsBusyRetiredOrSlow() throws Exception {
        for (Response failure : List.of(new Response(429, "", 0), new Response(503, "", 0), new Response(404, "", 0),
                new Response(200, OK, 3000))) {
            models.clear();
            responses.add(failure);
            respond(200, OK);
            EvaluatorReply reply = client("k").evaluate(REQUEST);

            assertThat(reply.model()).isEqualTo("fallback");
            assertThat(reply.usage().requests()).isEqualTo(2);
            assertThat(models).containsExactly("primary:generateContent", "fallback:generateContent");
        }
    }

    @Test
    void reportsTheLastReasonWhenBothModelsFail() {
        respond(503, "");
        respond(429, "");
        assertFailure("RATE_LIMITED", true, 2);
    }

    @Test
    void theDailyQuotaIsOnlyUsedUpWhenBothModelsSaySo() {
        String daily = GeminiQuotaTest.DAILY;
        respond(429, daily);
        respond(429, daily);
        assertFailure("DAILY_QUOTA", true, 2);
        respond(503, "");
        respond(429, daily);
        assertFailure("RATE_LIMITED", true, 2);
    }

    @Test
    void badRequestsAndBlockedRepliesAreFinal() {
        respond(400, "");
        assertFailure("HTTP_400", false, 1);
        respond(200, "{\"promptFeedback\":{\"blockReason\":\"SAFETY\"}}");
        assertFailure("BLOCKED", false, 1);
        respond(200, "{\"candidates\":[{\"finishReason\":\"SAFETY\"}]}");
        assertFailure("FINISH_SAFETY", false, 1);
    }

    @Test
    void cutOffOrEmptyRepliesCanBeRetried() {
        respond(200, OK.replace("STOP", "MAX_TOKENS"));
        respond(200, "{}");
        assertFailure("EMPTY_REPLY", true, 2);
    }

    @Test
    void withoutAKeyNothingIsSent() {
        EvaluatorLlmException failure =
                catchThrowableOfType(EvaluatorLlmException.class, () -> client("").evaluate(REQUEST));
        assertThat(failure.reason()).isEqualTo("NOT_CONFIGURED");
        assertThat(failure.retryable()).isFalse();
        assertThat(models).isEmpty();
    }

    private void assertFailure(String reason, boolean retryable, int requests) {
        EvaluatorLlmException failure =
                catchThrowableOfType(EvaluatorLlmException.class, () -> client("k").evaluate(REQUEST));
        assertThat(failure.reason()).isEqualTo(reason);
        assertThat(failure.retryable()).isEqualTo(retryable);
        assertThat(failure.usage().requests()).isEqualTo(requests);
    }

    private void respond(int status, String body) {
        responses.add(new Response(status, body, 0));
    }

    private GeminiEvaluatorLlm client(String key) {
        Duration second = Duration.ofSeconds(1);
        return new GeminiEvaluatorLlm(new GeminiProperties(key,
                "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta", "primary", "fallback", second, second,
                Duration.ofMillis(1), 1, "medium"), second);
    }
}
