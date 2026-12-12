package com.callcoach.ai.prompt;

import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.LinkedHashSet;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.springframework.core.io.ClassPathResource;

/**
 * A prompt file with {@code {{name}}} placeholders. Rendering is strict: a missing or unexpected value fails
 * loudly, so a prompt change can never silently send a raw placeholder to the LLM.
 */
public final class PromptTemplate {

    private static final Pattern PLACEHOLDER = Pattern.compile("\\{\\{([a-z_]+)}}");

    private final String path;
    private final String text;
    private final Set<String> names;

    private PromptTemplate(String path, String text) {
        this.path = path;
        this.text = text;
        Set<String> found = new LinkedHashSet<>();
        Matcher m = PLACEHOLDER.matcher(text);
        while (m.find()) {
            found.add(m.group(1));
        }
        this.names = Set.copyOf(found);
    }

    public static PromptTemplate load(String classpathLocation) {
        try (InputStream in = new ClassPathResource(classpathLocation).getInputStream()) {
            return new PromptTemplate(classpathLocation, new String(in.readAllBytes(), StandardCharsets.UTF_8).strip());
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read prompt " + classpathLocation, e);
        }
    }

    public Set<String> placeholders() {
        return names;
    }

    public String text() {
        return text;
    }

    public String render(Map<String, String> values) {
        if (!values.keySet().equals(names)) {
            throw new IllegalArgumentException(path + " expects " + names + " but got " + values.keySet());
        }
        Matcher m = PLACEHOLDER.matcher(text);
        StringBuilder out = new StringBuilder();
        while (m.find()) {
            m.appendReplacement(out, Matcher.quoteReplacement(values.get(m.group(1))));
        }
        m.appendTail(out);
        return out.toString();
    }
}
