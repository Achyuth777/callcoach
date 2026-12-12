package com.callcoach.spike;

import java.io.IOException;
import java.io.InputStream;
import java.net.http.HttpClient;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Objects;
import java.util.function.Function;

/**
 * Phase 0 spike: Gemini free tier as the interviewer.
 * Lists the models the key can use, then streams interviewer replies per model and records
 * time to first text, time to first complete sentence (when the browser can start speaking),
 * total time, control-line reliability and errors (429 = free-tier limit).
 */
public final class SpikeMain {

    /** Spacing between calls so the spike stays well inside free-tier requests-per-minute limits. */
    private static final Duration PAUSE = Duration.ofSeconds(5);

    record Turn(String model, int run, int status, Long firstTextMs, Long firstSentenceMs, Long totalMs,
                String control, boolean controlSeen, String spoken, String error) {
        boolean ok() {
            return error == null && firstTextMs != null;
        }
    }

    public static void main(String[] args) throws Exception {
        Config config = Config.load();
        Files.createDirectories(config.outDir.resolve("raw"));
        GeminiClient gemini = new GeminiClient(HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build(),
                config.geminiApiKey);

        List<GeminiClient.Model> available = gemini.listModels();
        StringBuilder modelList = new StringBuilder("# Models available to this key\n\n| Name | Display name | Methods |\n|---|---|---|\n");
        for (GeminiClient.Model m : available) {
            modelList.append("| ").append(m.name()).append(" | ").append(m.displayName()).append(" | ")
                    .append(String.join(", ", m.methods())).append(" |\n");
        }
        Files.writeString(config.outDir.resolve("models.md"), modelList.toString(), StandardCharsets.UTF_8);
        log(available.size() + " models listed (out/models.md)");

        List<String> models = config.models.isEmpty() ? pickFlashModels(available) : config.models;
        if (models.isEmpty()) {
            throw new IllegalStateException("No models chosen: set GEMINI_MODELS in spikes/.env (see out/models.md)");
        }
        String question = resource("/scenario/question.txt").strip();
        String answer = resource("/scenario/candidate-answer.txt").strip();
        String prompt = resource("/prompts/interviewer.md");
        String userText = "Question you asked: " + question + "\n\nCandidate's answer (speech transcript): " + answer;

        List<Turn> turns = new ArrayList<>();
        for (String model : models) {
            for (int run = 1; run <= config.runs; run++) {
                log("Turn " + model + " run " + run + "/" + config.runs + "…");
                ControlLineFilter filter = new ControlLineFilter();
                StringBuilder spoken = new StringBuilder();
                GeminiClient.Result r = gemini.stream(model, prompt, userText, delta -> spoken.append(filter.accept(delta)));
                spoken.append(filter.finish());
                Files.writeString(config.outDir.resolve("raw").resolve(model.replace('/', '_') + "-run" + run + ".txt"),
                        String.join("\n", r.rawLines()), StandardCharsets.UTF_8);
                Turn t = new Turn(model, run, r.status(), ms(r.firstTextNanos(), r.requestNanos()),
                        ms(r.firstSentenceNanos(), r.requestNanos()), ms(r.doneNanos(), r.requestNanos()),
                        filter.control().orElse(null), filter.controlSeen(), spoken.toString().strip(), r.error());
                turns.add(t);
                log(t.ok() ? "  first text " + t.firstTextMs() + " ms, first sentence " + t.firstSentenceMs() + " ms"
                        : "  failed: " + t.error());
                Thread.sleep(PAUSE.toMillis());
            }
        }
        writeReport(config.outDir.resolve("report.md"), models, config.runs, turns);
        log("Report written to " + config.outDir.resolve("report.md").toAbsolutePath());
    }

    /** Prefer Flash-family models that support generateContent (free-tier friendly). */
    static List<String> pickFlashModels(List<GeminiClient.Model> available) {
        return available.stream()
                .filter(m -> m.methods().contains("generateContent") && m.name().contains("flash")
                        && !m.name().contains("image") && !m.name().contains("tts") && !m.name().contains("live"))
                .map(GeminiClient.Model::name)
                .limit(3)
                .toList();
    }

    private static void writeReport(Path file, List<String> models, int runs, List<Turn> turns) throws IOException {
        StringBuilder md = new StringBuilder("# Phase 0 · Gemini interviewer results\n\n");
        md.append("Generated ").append(OffsetDateTime.now().withNano(0)).append(", ").append(runs)
                .append(" runs per model, medians in ms over successful runs. Models available: `out/models.md`.\n\n");
        md.append("| Model | OK runs | Request → first text | Request → first sentence | Total | Valid control line | 429s |\n");
        md.append("|---|---|---|---|---|---|---|\n");
        for (String model : models) {
            List<Turn> ts = turns.stream().filter(t -> t.model().equals(model)).toList();
            List<Turn> ok = ts.stream().filter(Turn::ok).toList();
            md.append("| ").append(model).append(" | ").append(ok.size()).append("/").append(ts.size())
                    .append(" | ").append(median(ok, Turn::firstTextMs))
                    .append(" | ").append(median(ok, Turn::firstSentenceMs))
                    .append(" | ").append(median(ok, Turn::totalMs))
                    .append(" | ").append(ts.stream().filter(t -> t.control() != null).count()).append("/").append(ts.size())
                    .append(" | ").append(ts.stream().filter(t -> t.status() == 429).count())
                    .append(" |\n");
        }
        md.append("\n\"First sentence\" is when the browser can start speaking (it speaks sentence by sentence).\n\n## Replies (spoken part)\n\n");
        for (Turn t : turns) {
            if (!t.spoken().isEmpty()) {
                md.append("- ").append(t.model()).append(" #").append(t.run()).append(" [").append(t.control()).append("]: ")
                        .append(t.spoken().replace("\n", " ")).append("\n");
            }
        }
        md.append("\n## Errors\n\n");
        List<Turn> failed = turns.stream().filter(t -> t.error() != null).toList();
        if (failed.isEmpty()) {
            md.append("None.\n");
        }
        failed.forEach(t -> md.append("- ").append(t.model()).append(" #").append(t.run()).append(": ")
                .append(t.error().replace("\n", " ")).append("\n"));
        Files.writeString(file, md.toString(), StandardCharsets.UTF_8);
    }

    private static String median(List<Turn> items, Function<Turn, Long> f) {
        List<Long> values = items.stream().map(f).filter(Objects::nonNull).sorted().toList();
        if (values.isEmpty()) {
            return "–";
        }
        int n = values.size();
        return String.valueOf(n % 2 == 1 ? values.get(n / 2) : (values.get(n / 2 - 1) + values.get(n / 2)) / 2);
    }

    private static Long ms(Long end, long start) {
        return end == null ? null : Math.round((end - start) / 1_000_000.0);
    }

    private static String resource(String path) throws IOException {
        try (InputStream in = SpikeMain.class.getResourceAsStream(path)) {
            if (in == null) {
                throw new IOException("Missing resource " + path);
            }
            return new String(in.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private static void log(String s) {
        System.out.println(s);
    }
}
