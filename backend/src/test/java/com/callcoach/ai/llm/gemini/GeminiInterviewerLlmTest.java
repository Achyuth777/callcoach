package com.callcoach.ai.llm.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.List;
import java.util.Queue;
import java.util.concurrent.ConcurrentLinkedQueue;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.function.Consumer;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.ai.llm.LlmRequest;
import com.callcoach.ai.llm.LlmResult;
import com.callcoach.ai.llm.ReplyListener;
import com.sun.net.httpserver.HttpExchange;
import com.sun.net.httpserver.HttpServer;

/** Runs the client against a local JDK HTTP server that plays Gemini: no network, no key, no quota. */
class GeminiInterviewerLlmTest {

    private static final String OK_STREAM = """
            data: {"candidates":[{"content":{"parts":[{"text":"Hello. "}]}}]}

            data: {"candidates":[{"content":{"parts":[{"text":"Tell me about yourself? <<next_question>>"}]}}],"usageMetadata":{"promptTokenCount":50,"candidatesTokenCount":12}}

            """;

    private HttpServer server;
    private final Queue<Consumer<HttpExchange>> responses = new ConcurrentLinkedQueue<>();
    private final List<String> paths = new CopyOnWriteArrayList<>();
    private final List<String> keys = new CopyOnWriteArrayList<>();
    private GeminiInterviewerLlm llm;

    @BeforeEach
    void startServer() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/", exchange -> {
            paths.add(exchange.getRequestURI().toString());
            keys.add(exchange.getRequestHeaders().getFirst("x-goog-api-key"));
            exchange.getRequestBody().readAllBytes();
            Consumer<HttpExchange> next = responses.poll();
            (next == null ? status(500) : next).accept(exchange);
        });
        server.setExecutor(Executors.newCachedThreadPool()); // a slow reply must not hold up the retry
        server.start();
    }

    @AfterEach
    void stop() {
        if (llm != null) {
            llm.close();
        }
        server.stop(0);
    }

    @Test
    void streamsTextAndReportsTokensAndTheModel() throws Exception {
        responses.add(sse(OK_STREAM));
        Recorder recorder = call(client("test-key", "fallback-model"));

        assertThat(recorder.text()).isEqualTo("Hello. Tell me about yourself? <<next_question>>");
        assertThat(recorder.result.model()).isEqualTo("primary-model");
        assertThat(recorder.result.attempts()).isEqualTo(1);
        assertThat(recorder.result.inputTokens()).isEqualTo(50);
        assertThat(recorder.result.outputTokens()).isEqualTo(12);
        assertThat(paths).containsExactly("/v1beta/models/primary-model:streamGenerateContent?alt=sse");
        assertThat(keys).containsExactly("test-key");
    }

    @Test
    void retriesOnceThenFallsBackOnRateLimits() throws Exception {
        responses.add(status(429));
        responses.add(status(503));
        responses.add(sse(OK_STREAM));
        Recorder recorder = call(client("k", "fallback-model"));

        assertThat(recorder.result.model()).isEqualTo("fallback-model");
        assertThat(recorder.result.attempts()).isEqualTo(3);
        assertThat(paths).extracting(p -> p.replaceAll(".*/models/|:.*", ""))
                .containsExactly("primary-model", "primary-model", "fallback-model");
    }

    @Test
    void aUsedUpDailyQuotaSkipsTheRetryAndTriesTheOtherModel() throws Exception {
        responses.add(status(429, GeminiQuotaTest.DAILY));
        responses.add(sse(OK_STREAM));
        assertThat(call(client("k", "fallback-model")).result.model()).isEqualTo("fallback-model");

        responses.add(status(429, GeminiQuotaTest.DAILY));
        responses.add(status(429, GeminiQuotaTest.DAILY));
        Recorder recorder = call(client("k", "fallback-model"));
        assertThat(recorder.failure.reason()).isEqualTo("DAILY_QUOTA");
        assertThat(recorder.failure.attempts()).isEqualTo(2);
    }

    @Test
    void aRetiredModelGoesStraightToTheFallback() throws Exception {
        responses.add(status(404));
        responses.add(sse(OK_STREAM));
        Recorder recorder = call(client("k", "fallback-model"));

        assertThat(recorder.result.model()).isEqualTo("fallback-model");
        assertThat(recorder.result.attempts()).isEqualTo(2);
    }

    @Test
    void aBadRequestIsNotRetried() throws Exception {
        responses.add(status(400));
        Recorder recorder = call(client("k", "fallback-model"));

        assertThat(recorder.failure.reason()).isEqualTo("HTTP_400");
        assertThat(paths).hasSize(1);
    }

    @Test
    void noFirstTokenInTimeIsRetried() throws Exception {
        responses.add(exchange -> {
            try {
                exchange.sendResponseHeaders(200, 0);
                Thread.sleep(1_500); // longer than the 300 ms first-token timeout
                exchange.close();
            } catch (Exception ignored) {
                // the client hung up, as it should
            }
        });
        responses.add(sse(OK_STREAM));
        Recorder recorder = call(client("k", ""));

        assertThat(recorder.result).isNotNull();
        assertThat(recorder.result.attempts()).isEqualTo(2);
    }

    @Test
    void aStreamCutAfterTextIsReportedWithThePartialTextAndNotRetried() throws Exception {
        responses.add(exchange -> {
            try {
                exchange.sendResponseHeaders(200, 0);
                OutputStream out = exchange.getResponseBody();
                out.write("data: {\"candidates\":[{\"content\":{\"parts\":[{\"text\":\"Hello. \"}]}}]}\n\n"
                        .getBytes(StandardCharsets.UTF_8));
                out.flush();
                Thread.sleep(1_500); // then silence until the 1 s stream timeout
                exchange.close();
            } catch (Exception ignored) {
                // the client hung up
            }
        });
        Recorder recorder = call(client("k", "fallback-model"));

        assertThat(recorder.failure.reason()).isEqualTo("INTERRUPTED_STREAM");
        assertThat(recorder.failure.partialText()).isEqualTo("Hello. ");
        assertThat(paths).hasSize(1);
    }

    @Test
    void withoutAKeyItFailsAtOnceWithoutCallingGemini() throws Exception {
        Recorder recorder = call(client("", "fallback-model"));

        assertThat(recorder.failure.reason()).isEqualTo("NOT_CONFIGURED");
        assertThat(paths).isEmpty();
    }

    @Test
    void theRequestBodyHasTheSystemPromptRolesAndLimits() {
        String body = GeminiInterviewerLlm.body(request());
        assertThat(body).contains("\"systemInstruction\":{\"parts\":[{\"text\":\"You are an interviewer.\"}]}")
                .contains("{\"role\":\"user\",\"parts\":[{\"text\":\"Begin.\"}]}")
                .contains("{\"role\":\"model\",\"parts\":[{\"text\":\"Hi\"}]}")
                .contains("\"maxOutputTokens\":400");
    }

    @Test
    void theKeyNeverAppearsInToString() {
        assertThat(props("secret-key", "").toString()).doesNotContain("secret-key").contains("<set>");
    }

    private GeminiInterviewerLlm client(String key, String fallback) {
        llm = new GeminiInterviewerLlm(props(key, fallback));
        return llm;
    }

    private GeminiProperties props(String key, String fallback) {
        String base = server == null ? "http://127.0.0.1:1/v1beta"
                : "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta";
        return new GeminiProperties(key, base, "primary-model", fallback, Duration.ofMillis(300),
                Duration.ofSeconds(1), Duration.ofMillis(10), 2, null);
    }

    private static LlmRequest request() {
        return new LlmRequest("You are an interviewer.", List.of(
                new LlmRequest.Message(LlmRequest.Speaker.CANDIDATE, "Begin."),
                new LlmRequest.Message(LlmRequest.Speaker.INTERVIEWER, "Hi"),
                new LlmRequest.Message(LlmRequest.Speaker.CANDIDATE, "I build APIs.")), 400, 0.7);
    }

    private static Recorder call(GeminiInterviewerLlm llm) throws InterruptedException {
        Recorder recorder = new Recorder();
        llm.streamReply(request(), recorder);
        assertThat(recorder.done.await(10, TimeUnit.SECONDS)).as("listener finished").isTrue();
        return recorder;
    }

    private static Consumer<HttpExchange> status(int code) {
        return status(code, "");
    }

    private static Consumer<HttpExchange> status(int code, String text) {
        return exchange -> {
            try {
                byte[] body = text.getBytes(StandardCharsets.UTF_8);
                exchange.sendResponseHeaders(code, body.length == 0 ? -1 : body.length);
                exchange.getResponseBody().write(body);
                exchange.close();
            } catch (IOException ignored) {
                // test server
            }
        };
    }

    private static Consumer<HttpExchange> sse(String stream) {
        return exchange -> {
            try {
                byte[] bytes = stream.getBytes(StandardCharsets.UTF_8);
                exchange.getResponseHeaders().add("Content-Type", "text/event-stream");
                exchange.sendResponseHeaders(200, bytes.length);
                exchange.getResponseBody().write(bytes);
                exchange.close();
            } catch (IOException ignored) {
                // test server
            }
        };
    }

    private static final class Recorder implements ReplyListener {
        final StringBuilder text = new StringBuilder();
        final CountDownLatch done = new CountDownLatch(1);
        volatile LlmResult result;
        volatile LlmFailure failure;

        @Override
        public synchronized void onDelta(String delta) {
            text.append(delta);
        }

        @Override
        public void onComplete(LlmResult r) {
            result = r;
            done.countDown();
        }

        @Override
        public void onError(LlmFailure f) {
            failure = f;
            done.countDown();
        }

        synchronized String text() {
            return text.toString();
        }
    }
}
