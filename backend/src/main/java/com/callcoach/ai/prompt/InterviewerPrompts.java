package com.callcoach.ai.prompt;

import java.io.IOException;
import java.io.InputStream;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.stream.IntStream;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.persona.Persona;

/**
 * The interviewer prompts, version {@value #VERSION} ({@code resources/prompts/interviewer/v1}). Prompt text lives in
 * those files, not in code; this class only fills in the values. Every interview records the version it used
 * ({@code interviews.prompt_version}).
 */
@Component
public class InterviewerPrompts {

    public static final String VERSION = "interviewer-v1";
    private static final String DIR = "prompts/interviewer/v1/";
    private static final Set<String> KEYS = Set.of("persona_name", "interview_type", "target_role", "seniority",
            "difficulty", "duration_minutes", "persona_style_guidance", "type_guidance", "question_plan",
            "current_question", "remaining_minutes", "time_instruction");

    private final PromptTemplate system = PromptTemplate.load(DIR + "system.md");
    private final String opening = PromptTemplate.load(DIR + "opening.md").text();
    private final String continuation = PromptTemplate.load(DIR + "continue.md").text();
    private final Map<InterviewType, String> typeGuidance = new EnumMap<>(InterviewType.class);
    private final Map<String, String> styleGuidance;

    public InterviewerPrompts() {
        for (InterviewType type : InterviewType.values()) {
            typeGuidance.put(type, PromptTemplate.load(DIR + type.name().toLowerCase() + ".md").text());
        }
        styleGuidance = loadStyles();
        if (!system.placeholders().equals(KEYS)) { // fail at startup, not mid-interview
            throw new IllegalStateException(DIR + "system.md placeholders " + system.placeholders()
                    + " do not match the values InterviewerPrompts fills in " + KEYS);
        }
    }

    /** The message that starts the interview: the LLM answers it with the greeting and the first question. */
    public String openingMessage() {
        return opening;
    }

    /** Sent when the last turn is the interviewer's (a reply cut off by an error), so the model speaks next. */
    public String continueMessage() {
        return continuation;
    }

    public String systemPrompt(InterviewerPromptInput in) {
        String style = styleGuidance.get(in.persona().style());
        if (style == null) {
            throw new IllegalArgumentException("No style guidance for persona style " + in.persona().style());
        }
        Map<String, String> values = new HashMap<>();
        values.put("persona_name", in.persona().name());
        values.put("interview_type", in.type().label());
        values.put("target_role", quoted(in.targetRole()));
        values.put("seniority", in.seniority().label());
        values.put("difficulty", in.difficulty().label());
        values.put("duration_minutes", Integer.toString(in.durationMinutes()));
        values.put("persona_style_guidance", style);
        values.put("type_guidance", typeGuidance.get(in.type()));
        values.put("question_plan", numbered(in));
        String current = in.plan().topic(in.questionIndex());
        values.put("current_question", current == null ? "none left; wrap up"
                : (in.questionIndex() + 1) + " of " + in.plan().size() + ": " + current);
        values.put("remaining_minutes", Integer.toString(Math.max(0, in.remainingMinutes())));
        values.put("time_instruction", timeInstruction(in, current == null));
        return system.render(values);
    }

    private static String timeInstruction(InterviewerPromptInput in, boolean planDone) {
        if (in.wrapUpNow() || planDone) {
            return "- It is time to wrap up: do not start a new topic. Finish the current point, ask whether the "
                    + "candidate has any questions, then close politely with <<end>> once they have nothing more.";
        }
        return "- Pace yourself so all topics fit in the time left; if time is short, move on rather than following up.";
    }

    private static String numbered(InterviewerPromptInput in) {
        return String.join("\n", IntStream.range(0, in.plan().size())
                .mapToObj(i -> (i + 1) + ". " + in.plan().topics().get(i)).toList());
    }

    /**
     * The role is free text typed by the candidate (≤ 80 chars): one line, no control-line brackets, in quotes, so it
     * reads as data rather than as instructions.
     */
    static String quoted(String targetRole) {
        String clean = targetRole.replaceAll("[\\r\\n\\t]+", " ").replace("<", "").replace(">", "")
                .replace("\"", "'").strip();
        return "\"" + clean + "\"";
    }

    private static Map<String, String> loadStyles() {
        try (InputStream in = new ClassPathResource(DIR + "styles.yaml").getInputStream()) {
            Map<String, Object> raw = new Yaml(new SafeConstructor(new LoaderOptions())).load(in);
            Map<String, String> styles = new HashMap<>();
            raw.forEach((key, value) -> styles.put(key, String.valueOf(value).strip()));
            for (String required : Persona.STYLES) {
                if (!styles.containsKey(required)) {
                    throw new IllegalStateException(DIR + "styles.yaml has no entry for " + required);
                }
            }
            return Map.copyOf(styles);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read " + DIR + "styles.yaml", e);
        }
    }
}
