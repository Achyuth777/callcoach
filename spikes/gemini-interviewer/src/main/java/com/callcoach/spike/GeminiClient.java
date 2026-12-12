package com.callcoach.spike;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Iterator;
import java.util.List;
import java.util.function.Consumer;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;

/**
 * Minimal Gemini API client over REST with the JDK HttpClient: list models, stream a reply (SSE).
 * The key goes in the x-goog-api-key header, never in the URL, so it can't leak into logs.
 */
final class GeminiClient {

    private static final String BASE = "https://generativelanguage.googleapis.com/v1beta";
    private static final ObjectMapper JSON = new ObjectMapper();
    private static final int MAX_RAW_LINES = 30;

    record Model(String name, String displayName, List<String> methods) {
    }

    record Result(int status, long requestNanos, Long firstTextNanos, Long firstSentenceNanos, long doneNanos,
                  String text, List<String> rawLines, String error) {
        boolean ok() {
            return error == null && firstTextNanos != null;
        }
    }

    private final HttpClient http;
    private final String apiKey;

    GeminiClient(HttpClient http, String apiKey) {
        this.http = http;
        this.apiKey = apiKey;
    }

    /** GET /v1beta/models */
    List<Model> listModels() throws IOException, InterruptedException {
        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + "/models?pageSize=1000"))
                .timeout(Duration.ofSeconds(20))
                .header("x-goog-api-key", apiKey)
                .GET().build();
        HttpResponse<String> response = http.send(request, HttpResponse.BodyHandlers.ofString());
        if (response.statusCode() != 200) {
            throw new IOException("list models failed: HTTP " + response.statusCode() + " " + snippet(response.body()));
        }
        List<Model> models = new ArrayList<>();
        for (JsonNode m : JSON.readTree(response.body()).path("models")) {
            List<String> methods = new ArrayList<>();
            m.path("supportedGenerationMethods").forEach(x -> methods.add(x.asText()));
            models.add(new Model(m.path("name").asText(), m.path("displayName").asText(), methods));
        }
        return models;
    }

    /** POST /v1beta/{model}:streamGenerateContent?alt=sse — one interviewer reply. */
    Result stream(String model, String systemPrompt, String userText, Consumer<String> onText) {
        String name = model.startsWith("models/") ? model : "models/" + model;
        ObjectNode body = JSON.createObjectNode();
        body.putObject("systemInstruction").putArray("parts").addObject().put("text", systemPrompt);
        ObjectNode content = body.putArray("contents").addObject().put("role", "user");
        content.putArray("parts").addObject().put("text", userText);
        body.putObject("generationConfig").put("maxOutputTokens", 400).put("temperature", 0.7);

        HttpRequest request = HttpRequest.newBuilder(URI.create(BASE + "/" + name + ":streamGenerateContent?alt=sse"))
                .timeout(Duration.ofSeconds(60))
                .header("x-goog-api-key", apiKey)
                .header("Content-Type", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(body.toString())).build();

        long start = System.nanoTime();
        Long firstText = null;
        Long firstSentence = null;
        StringBuilder text = new StringBuilder();
        List<String> raw = new ArrayList<>();
        try {
            HttpResponse<Stream<String>> response = http.send(request, HttpResponse.BodyHandlers.ofLines());
            if (response.statusCode() != 200) {
                String err = response.body().collect(Collectors.joining("\n"));
                return new Result(response.statusCode(), start, null, null, System.nanoTime(), "", List.of(snippet(err)),
                        "HTTP " + response.statusCode() + " " + snippet(err));
            }
            try (Stream<String> lines = response.body()) {
                Iterator<String> it = lines.iterator();
                while (it.hasNext()) {
                    String line = it.next();
                    if (raw.size() < MAX_RAW_LINES && !line.isBlank()) {
                        raw.add(line);
                    }
                    String delta = GeminiSse.textOf(line);
                    if (delta.isEmpty()) {
                        continue;
                    }
                    long now = System.nanoTime();
                    if (firstText == null) {
                        firstText = now;
                    }
                    text.append(delta);
                    if (firstSentence == null && GeminiSse.hasCompleteSentence(text.toString())) {
                        firstSentence = now;
                    }
                    onText.accept(delta);
                }
            }
            return new Result(200, start, firstText, firstSentence, System.nanoTime(), text.toString(), raw,
                    firstText == null ? "stream ended without text" : null);
        } catch (Exception e) {
            return new Result(0, start, firstText, firstSentence, System.nanoTime(), text.toString(), raw, e.toString());
        }
    }

    private static String snippet(String s) {
        return s.length() > 400 ? s.substring(0, 400) + "…" : s;
    }
}
