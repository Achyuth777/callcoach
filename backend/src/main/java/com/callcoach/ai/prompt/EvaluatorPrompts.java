package com.callcoach.ai.prompt;

import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

import org.springframework.stereotype.Component;

import com.callcoach.evaluation.domain.EvaluationInput;
import com.callcoach.evaluation.rubric.Rubric;
import com.callcoach.evaluation.rubric.Rubric.Criterion;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * The evaluator prompt, version {@value #VERSION} ({@code resources/prompts/evaluator/v1}). As with
 * {@link InterviewerPrompts}, the wording lives in the files; this class fills in the values.
 */
@Component
public class EvaluatorPrompts {

    public static final String VERSION = "evaluator-v1";
    private static final String DIR = "prompts/evaluator/v1/";
    private static final Set<String> KEYS = Set.of("interview_type", "target_role", "seniority", "difficulty",
            "criteria");
    private static final JsonMapper JSON = JsonMapper.builder().build();

    private final PromptTemplate system = PromptTemplate.load(DIR + "system.md");
    private final JsonNode schema = JSON.readTree(PromptTemplate.load(DIR + "output-schema.json").text());

    public EvaluatorPrompts() {
        if (!system.placeholders().equals(KEYS)) { // fail at startup, not after an interview
            throw new IllegalStateException(DIR + "system.md placeholders " + system.placeholders()
                    + " do not match the values EvaluatorPrompts fills in " + KEYS);
        }
    }

    public String systemPrompt(Rubric rubric, EvaluationInput input) {
        return system.render(Map.of(
                "interview_type", input.type().label(),
                "target_role", InterviewerPrompts.quoted(input.targetRole()),
                "seniority", input.seniority().label(),
                "difficulty", input.difficulty().label(),
                "criteria", rubric.criteria().stream().map(EvaluatorPrompts::describe)
                        .collect(Collectors.joining("\n\n"))));
    }

    /**
     * The transcript as one JSON object per line. Escaping means a candidate cannot fake another speaker's turn or
     * break out of the transcript, whatever they say or type.
     */
    public String transcriptMessage(EvaluationInput input) {
        return input.turns().stream()
                .map(turn -> JSON.createObjectNode().put("turn", turn.seq()).put("speaker", turn.speaker())
                        .put("text", turn.text()).toString())
                .collect(Collectors.joining("\n"));
    }

    /** The output schema with one required entry per rubric criterion. */
    public String outputSchema(Rubric rubric) {
        ObjectNode report = (ObjectNode) schema.path("report").deepCopy();
        JsonNode criteria = report.path("properties").path("criteria");
        ObjectNode properties = (ObjectNode) criteria.path("properties");
        ArrayNode required = (ArrayNode) criteria.path("required");
        for (String key : rubric.keys()) {
            properties.set(key, schema.path("criterion").deepCopy());
            required.add(key);
        }
        return report.toString();
    }

    private static String describe(Criterion criterion) {
        return "### " + criterion.label() + " (key: " + criterion.key() + ")\n" + criterion.description()
                + "\n- 1: " + criterion.anchors().get(1)
                + "\n- 3: " + criterion.anchors().get(3)
                + "\n- 5: " + criterion.anchors().get(5);
    }
}
