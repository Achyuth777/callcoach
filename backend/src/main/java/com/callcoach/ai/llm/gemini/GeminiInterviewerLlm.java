package com.callcoach.ai.llm.gemini;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.ScheduledFuture;
import java.util.concurrent.ThreadFactory;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicInteger;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.callcoach.ai.llm.Cancellable;
import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmFailure;
import com.callcoach.ai.llm.LlmRequest;
import com.callcoach.ai.llm.LlmResult;
import com.callcoach.ai.llm.ReplyListener;
import com.callcoach.common.logging.LogContext;

import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Gemini {@code streamGenerateContent} over SSE with the JDK HTTP client (no SDK dependency).
 *
 * <p>Resilience (ARCHITECTURE §3.3): no text within the first-token timeout, HTTP 429 or 5xx, or an I/O error
 * before any text → one retry on the primary model after a short backoff, then the fallback model. A 404 (model
 * retired) skips straight to the fallback. Other 4xx errors are not retried. Once text has reached the caller a
 * failure is reported as is, never retried, so the candidate never hears a sentence twice.
 *
 * <p>Concurrency is bounded by a fixed worker pool ({@code max-concurrent-calls}), which also caps how fast the
 * free quota can be spent.
 */
public class GeminiInterviewerLlm implements InterviewerLlm, AutoCloseable {

    private static final int MAX_ERROR_BYTES = 64 * 1024;
    static final String PROVIDER = "GEMINI";
    private static final Logger log = LoggerFactory.getLogger(GeminiInterviewerLlm.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final GeminiProperties props;
    private final HttpClient http;
    private final ExecutorService workers;
    private final ScheduledExecutorService timers;

    public GeminiInterviewerLlm(GeminiProperties props) {
        this.props = props;
        this.http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
        this.workers = Executors.newFixedThreadPool(props.maxConcurrentCalls(), daemon("llm-gemini-"));
        this.timers = Executors.newSingleThreadScheduledExecutor(daemon("llm-gemini-timer-"));
        if (!props.configured()) {
            log.warn("GEMINI_API_KEY is not set: interviews will fail with LLM_UNAVAILABLE. "
                    + "Set it in backend/.env, or use LLM_PROVIDER=fake for local UI work.");
        }
    }

    @Override
    public String provider() {
        return PROVIDER;
    }

    @Override
    public String primaryModel() {
        return props.primaryModel();
    }

    @Override
    public boolean available() {
        return props.configured();
    }

    @Override
    public Cancellable streamReply(LlmRequest request, ReplyListener listener) {
        Call call = new Call(request, listener);
        workers.execute(LogContext.carry(call::run));
        return call::cancel;
    }

    @Override
    public void close() {
        workers.shutdownNow();
        timers.shutdownNow();
    }

    /** Models to try in order: primary, primary again, then the fallback (if configured and different). */
    private List<String> attemptPlan() {
        List<String> plan = new ArrayList<>(List.of(props.primaryModel(), props.primaryModel()));
        String fallback = props.fallbackModel();
        if (fallback != null && !fallback.isBlank() && !fallback.equals(props.primaryModel())) {
            plan.add(fallback);
        }
        return plan;
    }

    private enum Kind { SUCCESS, RETRYABLE, MODEL_UNUSABLE, FATAL }

    private record Outcome(Kind kind, String reason, long inputTokens, long outputTokens) {
        static Outcome failed(Kind kind, String reason) {
            return new Outcome(kind, reason, 0, 0);
        }
    }

    private final class Call {

        private final LlmRequest request;
        private final ReplyListener listener;
        private final StringBuilder streamed = new StringBuilder();
        private final long startNanos = System.nanoTime();
        private long firstTokenNanos = -1;
        private volatile boolean cancelled;
        private volatile boolean timedOut; // set by a watchdog; read by the worker
        private Thread activeThread;
        private InputStream activeBody;

        Call(LlmRequest request, ReplyListener listener) {
            this.request = request;
            this.listener = listener;
        }

        void cancel() {
            cancelled = true;
            interruptActive();
        }

        /** Stops the attempt in progress: interrupts a pending send and closes a body being read. */
        private synchronized void interruptActive() {
            if (activeThread != null) {
                activeThread.interrupt();
            }
            if (activeBody != null) {
                try {
                    activeBody.close(); // a blocked read does not react to interrupts; closing ends it
                } catch (IOException ignored) {
                    // closing anyway
                }
            }
        }

        private synchronized void setActive(Thread thread) {
            activeThread = thread;
            if (thread == null) {
                activeBody = null;
            }
        }

        private synchronized boolean setBody(InputStream body) {
            activeBody = body;
            return !timedOut && !cancelled;
        }

        void run() {
            if (!props.configured()) {
                fail(new LlmFailure("NOT_CONFIGURED", 0, ""));
                return;
            }
            List<String> plan = attemptPlan();
            int attempts = 0;
            String lastReason = "UNKNOWN";
            int step = 0;
            boolean dailyQuotaGone = true; // until a model fails for another reason
            while (step < plan.size() && !cancelled) {
                if (step > 0 && !sleep(props.retryBackoff().multipliedBy(step))) {
                    return;
                }
                String model = plan.get(step);
                attempts++;
                Outcome outcome = attempt(model);
                if (cancelled) {
                    return;
                }
                if (outcome.kind() == Kind.SUCCESS) {
                    long total = millisSince(startNanos);
                    long firstToken = firstTokenNanos < 0 ? total : (firstTokenNanos - startNanos) / 1_000_000;
                    log.info("llm.reply provider={} model={} attempts={} firstTokenMs={} totalMs={} inTokens={} outTokens={}",
                            PROVIDER, model, attempts, firstToken, total, outcome.inputTokens(), outcome.outputTokens());
                    listener.onComplete(new LlmResult(PROVIDER, model, attempts, outcome.inputTokens(),
                            outcome.outputTokens(), firstToken, total));
                    return;
                }
                lastReason = outcome.reason();
                dailyQuotaGone &= LlmFailure.DAILY_QUOTA.equals(lastReason);
                log.warn("llm.attempt_failed provider={} model={} attempt={} reason={}", PROVIDER, model, attempts,
                        outcome.reason());
                if (!streamed.isEmpty()) {
                    fail(new LlmFailure("INTERRUPTED_STREAM", attempts, streamed.toString()));
                    return;
                }
                step = switch (outcome.kind()) {
                    case RETRYABLE -> step + 1;
                    case MODEL_UNUSABLE -> plan.size() > 2 && step < 2 ? 2 : plan.size();
                    default -> plan.size();
                };
            }
            if (LlmFailure.DAILY_QUOTA.equals(lastReason) && !dailyQuotaGone) {
                lastReason = "RATE_LIMITED"; // the other model may work again soon
            }
            if (!cancelled) {
                fail(new LlmFailure(lastReason, attempts, ""));
            }
        }

        private Outcome attempt(String model) {
            timedOut = false;
            setActive(Thread.currentThread());
            ScheduledFuture<?> firstTokenWatchdog = timers.schedule(() -> {
                if (firstTokenNanos < 0) {
                    timedOut = true;
                    interruptActive();
                }
            }, props.firstTokenTimeout().toMillis(), TimeUnit.MILLISECONDS);
            ScheduledFuture<?> streamWatchdog = timers.schedule(() -> {
                timedOut = true;
                interruptActive();
            }, props.streamTimeout().toMillis(), TimeUnit.MILLISECONDS);
            try {
                return send(model);
            } catch (IOException e) {
                return Outcome.failed(Kind.RETRYABLE, timedOut ? "TIMEOUT" : "IO");
            } catch (InterruptedException e) {
                return Outcome.failed(Kind.RETRYABLE, timedOut ? "TIMEOUT" : "CANCELLED");
            } finally {
                firstTokenWatchdog.cancel(false);
                streamWatchdog.cancel(false);
                setActive(null);
                Thread.interrupted(); // clear a late interrupt before the thread does anything else
            }
        }

        private Outcome send(String model) throws IOException, InterruptedException {
            HttpRequest httpRequest = HttpRequest.newBuilder(
                            URI.create(props.baseUrl() + "/models/" + model + ":streamGenerateContent?alt=sse"))
                    .timeout(props.streamTimeout())
                    .header("x-goog-api-key", props.apiKey())
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(body(request)))
                    .build();
            HttpResponse<InputStream> response = http.send(httpRequest, HttpResponse.BodyHandlers.ofInputStream());
            if (!setBody(response.body())) {
                response.body().close();
                return Outcome.failed(Kind.RETRYABLE, cancelled ? "CANCELLED" : "TIMEOUT");
            }
            int status = response.statusCode();
            if (status != 200) {
                String error;
                try (InputStream in = response.body()) {
                    error = new String(in.readNBytes(MAX_ERROR_BYTES), StandardCharsets.UTF_8);
                }
                if (status == 429) {
                    return GeminiQuota.dailyLimitReached(error)
                            ? Outcome.failed(Kind.MODEL_UNUSABLE, LlmFailure.DAILY_QUOTA)
                            : Outcome.failed(Kind.RETRYABLE, "RATE_LIMITED");
                }
                if (status >= 500) {
                    return Outcome.failed(Kind.RETRYABLE, "HTTP_" + status);
                }
                return Outcome.failed(status == 404 ? Kind.MODEL_UNUSABLE : Kind.FATAL, "HTTP_" + status);
            }
            long inputTokens = 0;
            long outputTokens = 0;
            try (BufferedReader lines = new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
                String line;
                while ((line = lines.readLine()) != null) {
                    if (cancelled) {
                        return Outcome.failed(Kind.FATAL, "CANCELLED");
                    }
                    GeminiSse.Chunk chunk = GeminiSse.parse(line);
                    if (chunk.promptTokens() >= 0) {
                        inputTokens = chunk.promptTokens();
                    }
                    if (chunk.outputTokens() >= 0) {
                        outputTokens = chunk.outputTokens();
                    }
                    if (!chunk.text().isEmpty()) {
                        if (firstTokenNanos < 0) {
                            firstTokenNanos = System.nanoTime();
                        }
                        streamed.append(chunk.text());
                        if (!cancelled) {
                            listener.onDelta(chunk.text());
                        }
                    }
                }
            }
            if (timedOut) {
                return Outcome.failed(Kind.RETRYABLE, "TIMEOUT");
            }
            if (streamed.isEmpty()) {
                return Outcome.failed(Kind.RETRYABLE, "EMPTY_REPLY");
            }
            return new Outcome(Kind.SUCCESS, "OK", inputTokens, outputTokens);
        }

        private void fail(LlmFailure failure) {
            log.warn("llm.reply_failed provider={} reason={} attempts={} totalMs={}", PROVIDER, failure.reason(),
                    failure.attempts(), millisSince(startNanos));
            listener.onError(failure);
        }

        private boolean sleep(Duration duration) {
            try {
                Thread.sleep(duration.toMillis());
                return !cancelled;
            } catch (InterruptedException e) {
                Thread.currentThread().interrupt();
                return false;
            }
        }
    }

    static String body(LlmRequest request) {
        ObjectNode body = JSON.createObjectNode();
        body.putObject("systemInstruction").putArray("parts").addObject().put("text", request.systemPrompt());
        ArrayNode contents = body.putArray("contents");
        for (LlmRequest.Message message : request.messages()) {
            ObjectNode content = contents.addObject()
                    .put("role", message.speaker() == LlmRequest.Speaker.CANDIDATE ? "user" : "model");
            content.putArray("parts").addObject().put("text", message.text());
        }
        body.putObject("generationConfig")
                .put("maxOutputTokens", request.maxOutputTokens())
                .put("temperature", request.temperature());
        return body.toString();
    }

    private static long millisSince(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000;
    }

    private static ThreadFactory daemon(String prefix) {
        AtomicInteger counter = new AtomicInteger();
        return runnable -> {
            Thread thread = new Thread(runnable, prefix + counter.incrementAndGet());
            thread.setDaemon(true);
            return thread;
        };
    }
}
