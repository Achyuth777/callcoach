package com.callcoach.spike;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Arrays;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Spike settings from spikes/.env (git-ignored); real environment variables win.
 * The key stays in memory only and is never printed or written to the report.
 */
final class Config {

    final String geminiApiKey;
    /** Empty = pick up to three "flash" models from the account's model list. */
    final List<String> models;
    final int runs;
    final Path outDir;

    private Config(Map<String, String> v) {
        String key = v.get("GEMINI_API_KEY");
        if (key == null || key.isBlank()) {
            throw new IllegalStateException("GEMINI_API_KEY is missing: add it to spikes/.env (see spikes/.env.example)");
        }
        this.geminiApiKey = key.trim();
        this.models = list(v.getOrDefault("GEMINI_MODELS", ""));
        this.runs = Integer.parseInt(v.getOrDefault("SPIKE_RUNS", "3").trim());
        this.outDir = Path.of(v.getOrDefault("SPIKE_OUT_DIR", "out").trim());
        if (runs < 1 || runs > 10) {
            throw new IllegalArgumentException("SPIKE_RUNS must be between 1 and 10");
        }
    }

    static Config load() throws IOException {
        Map<String, String> values = new HashMap<>();
        for (Path candidate : List.of(Path.of("..", ".env"), Path.of(".env"))) {
            if (Files.isRegularFile(candidate)) {
                values.putAll(parseEnvFile(Files.readAllLines(candidate, StandardCharsets.UTF_8)));
                break;
            }
        }
        System.getenv().forEach((k, val) -> {
            if (k.startsWith("GEMINI_") || k.startsWith("SPIKE_")) {
                values.put(k, val);
            }
        });
        return new Config(values);
    }

    static Map<String, String> parseEnvFile(List<String> lines) {
        Map<String, String> values = new HashMap<>();
        for (String raw : lines) {
            String line = raw.trim();
            if (line.isEmpty() || line.startsWith("#") || !line.contains("=")) {
                continue;
            }
            int eq = line.indexOf('=');
            String value = line.substring(eq + 1).trim();
            if (value.length() >= 2 && (value.startsWith("\"") && value.endsWith("\"")
                    || value.startsWith("'") && value.endsWith("'"))) {
                value = value.substring(1, value.length() - 1);
            }
            values.put(line.substring(0, eq).trim(), value);
        }
        return values;
    }

    private static List<String> list(String csv) {
        return Arrays.stream(csv.split(",")).map(String::trim).filter(s -> !s.isEmpty()).toList();
    }
}
