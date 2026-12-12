package com.callcoach.ai.llm.fake;

import java.util.ArrayList;
import java.util.List;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;

import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ArrayNode;
import tools.jackson.databind.node.ObjectNode;

/**
 * Test double for local UI work ({@code LLM_PROVIDER=fake}) and tests: no network, no quota. Scores the criteria in
 * the schema 2, 3, 4, 2, ... with real quotes from the transcript. The texts say they are placeholders.
 */
public class FakeEvaluatorLlm implements EvaluatorLlm {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final int QUOTE_WORDS = 8;

    @Override
    public String provider() {
        return "FAKE";
    }

    @Override
    public EvaluatorReply evaluate(EvaluatorRequest request) {
        List<JsonNode> answers = new ArrayList<>();
        List<JsonNode> questions = new ArrayList<>();
        for (String line : request.transcript().split("\n")) {
            JsonNode turn = JSON.readTree(line);
            ("CANDIDATE".equals(turn.path("speaker").asString()) ? answers : questions).add(turn);
        }
        ObjectNode report = JSON.createObjectNode();
        report.put("summary", "Placeholder summary from the fake evaluator. These scores mean nothing.");
        report.putArray("strengths").add("Placeholder strength.");
        report.putArray("improvements").add("Placeholder improvement.");
        ObjectNode criteria = report.putObject("criteria");
        int i = 0;
        for (JsonNode key : JSON.readTree(request.jsonSchema()).path("properties").path("criteria").path("required")) {
            JsonNode answer = answers.get(i % answers.size());
            List<String> words = List.of(answer.path("text").asString().strip().split("\\s+"));
            ObjectNode criterion = criteria.putObject(key.asString());
            criterion.putArray("evidence").addObject()
                    .put("turn", answer.path("turn").asInt())
                    .put("quote", String.join(" ", words.subList(0, Math.min(QUOTE_WORDS, words.size()))));
            criterion.put("feedback", "Placeholder feedback.");
            criterion.put("score", 2 + i % 3);
            i++;
        }
        ArrayNode reviews = report.putArray("questions");
        for (JsonNode question : questions.subList(0, Math.min(3, questions.size()))) {
            ObjectNode review = reviews.addObject();
            review.put("question", question.path("text").asString());
            review.put("answerSummary", "Placeholder answer summary.");
            review.putArray("strongPoints").add("Placeholder strong point.");
            review.putArray("missingPoints").add("Placeholder missing point.");
            review.put("strongerAnswerOutline", "Placeholder outline of a stronger answer.");
        }
        return new EvaluatorReply(report.toString(), "fake", new EvaluatorUsage(1, 0, 0));
    }
}
