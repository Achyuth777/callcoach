package com.callcoach.ai.llm.gemini;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.LinkedHashSet;
import java.util.Set;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutionException;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.llm.LlmFailure;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Gemini {@code generateContent} with JSON output. One try on the primary model, then one on the fallback model;
 * longer waits between tries are the evaluation worker's job. Candidate text and the API key are never logged.
 */
public class GeminiEvaluatorLlm implements EvaluatorLlm {

    private static final Logger log = LoggerFactory.getLogger(GeminiEvaluatorLlm.class);
    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String MODEL_RETIRED = "HTTP_404";

    private final GeminiProperties props;
    private final Duration requestTimeout;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public GeminiEvaluatorLlm(GeminiProperties props, Duration requestTimeout) {
        this.props = props;
        this.requestTimeout = requestTimeout;
    }

    @Override
    public String provider() {
        return GeminiInterviewerLlm.PROVIDER;
    }

    @Override
    public EvaluatorReply evaluate(EvaluatorRequest request) throws EvaluatorLlmException {
        if (!props.configured()) {
            throw new EvaluatorLlmException("NOT_CONFIGURED", false, EvaluatorUsage.NONE);
        }
        EvaluatorUsage usage = EvaluatorUsage.NONE;
        String reason = "UNKNOWN";
        boolean retryable = false;
        boolean dailyQuotaGone = true; // until a model fails for another reason
        for (String model : models()) {
            long start = System.nanoTime();
            try {
                EvaluatorReply reply = send(model, request);
                log.info("llm.evaluation provider={} model={} totalMs={} inTokens={} outTokens={}", provider(), model,
                        millisSince(start), reply.usage().inputTokens(), reply.usage().outputTokens());
                return new EvaluatorReply(reply.json(), model, usage.plus(reply.usage()));
            } catch (EvaluatorLlmException failed) {
                log.warn("llm.evaluation_failed provider={} model={} totalMs={} reason={}", provider(), model,
                        millisSince(start), failed.reason());
                usage = usage.plus(failed.usage());
                reason = failed.reason();
                retryable |= failed.retryable();
                dailyQuotaGone &= LlmFailure.DAILY_QUOTA.equals(failed.reason());
                if (Thread.currentThread().isInterrupted()
                        || !failed.retryable() && !MODEL_RETIRED.equals(failed.reason())) {
                    break;
                }
            }
        }
        if (LlmFailure.DAILY_QUOTA.equals(reason) && !dailyQuotaGone) {
            reason = "RATE_LIMITED"; // the other model may work again soon
        }
        throw new EvaluatorLlmException(reason, retryable, usage);
    }

    private Set<String> models() {
        Set<String> models = new LinkedHashSet<>();
        models.add(props.primaryModel());
        if (props.fallbackModel() != null && !props.fallbackModel().isBlank()) {
            models.add(props.fallbackModel());
        }
        return models;
    }

    private EvaluatorReply send(String model, EvaluatorRequest request) throws EvaluatorLlmException {
        HttpRequest httpRequest = HttpRequest.newBuilder(
                        URI.create(props.baseUrl() + "/models/" + model + ":generateContent"))
                .timeout(requestTimeout)
                .header("x-goog-api-key", props.apiKey())
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body(request)))
                .build();
        // The request's own timeout ends with the response headers; waiting on the future also covers the body.
        CompletableFuture<HttpResponse<String>> call =
                http.sendAsync(httpRequest, HttpResponse.BodyHandlers.ofString());
        HttpResponse<String> response;
        try {
            response = call.get(requestTimeout.toMillis(), TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) {
            call.cancel(true);
            Thread.currentThread().interrupt();
            throw failure("INTERRUPTED", true);
        } catch (TimeoutException e) {
            call.cancel(true);
            throw failure("TIMEOUT", true);
        } catch (ExecutionException e) {
            boolean io = e.getCause() instanceof IOException && !(e.getCause() instanceof HttpTimeoutException);
            throw failure(io ? "IO" : "TIMEOUT", true);
        }
        int status = response.statusCode();
        if (status != 200) {
            String reason = status != 429 ? "HTTP_" + status
                    : GeminiQuota.dailyLimitReached(response.body()) ? LlmFailure.DAILY_QUOTA : "RATE_LIMITED";
            throw failure(reason, status == 429 || status >= 500);
        }
        return read(response.body(), model);
    }

    private static EvaluatorReply read(String body, String model) throws EvaluatorLlmException {
        JsonNode root;
        try {
            root = JSON.readTree(body);
        } catch (JacksonException malformed) {
            throw failure("MALFORMED_RESPONSE", true);
        }
        JsonNode tokens = root.path("usageMetadata");
        EvaluatorUsage usage = new EvaluatorUsage(1, tokens.path("promptTokenCount").asLong(0),
                tokens.path("candidatesTokenCount").asLong(0) + tokens.path("thoughtsTokenCount").asLong(0));
        if (root.path("promptFeedback").hasNonNull("blockReason")) {
            throw new EvaluatorLlmException("BLOCKED", false, usage);
        }
        JsonNode candidate = root.path("candidates").path(0);
        String finish = candidate.path("finishReason").asString("STOP");
        if (!"STOP".equals(finish)) {
            boolean truncated = "MAX_TOKENS".equals(finish);
            throw new EvaluatorLlmException(truncated ? "TRUNCATED" : "FINISH_" + finish, truncated, usage);
        }
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.path("content").path("parts")) {
            if (!part.path("thought").asBoolean(false)) {
                text.append(part.path("text").asString(""));
            }
        }
        if (text.isEmpty()) {
            throw new EvaluatorLlmException("EMPTY_REPLY", true, usage);
        }
        return new EvaluatorReply(text.toString(), model, usage);
    }

    private String body(EvaluatorRequest request) {
        ObjectNode body = JSON.createObjectNode();
        body.putObject("systemInstruction").putArray("parts").addObject().put("text", request.systemPrompt());
        body.putArray("contents").addObject().put("role", "user")
                .putArray("parts").addObject().put("text", request.transcript());
        ObjectNode config = body.putObject("generationConfig")
                .put("maxOutputTokens", request.maxOutputTokens())
                .put("temperature", request.temperature())
                .put("responseMimeType", "application/json");
        config.set("responseJsonSchema", JSON.readTree(request.jsonSchema()));
        if (props.evaluatorThinkingLevel() != null && !props.evaluatorThinkingLevel().isBlank()) {
            config.putObject("thinkingConfig").put("thinkingLevel", props.evaluatorThinkingLevel());
        }
        return body.toString();
    }

    private static EvaluatorLlmException failure(String reason, boolean retryable) {
        return new EvaluatorLlmException(reason, retryable, new EvaluatorUsage(1, 0, 0));
    }

    private static long millisSince(long startNanos) {
        return (System.nanoTime() - startNanos) / 1_000_000;
    }
}
