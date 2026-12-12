package com.callcoach.evaluation.domain;

import java.util.ArrayList;
import java.util.List;

import com.callcoach.evaluation.domain.EvaluationReport.CriterionScore;
import com.callcoach.evaluation.domain.EvaluationReport.Evidence;
import com.callcoach.evaluation.domain.EvaluationReport.QuestionReview;
import com.callcoach.evaluation.rubric.Rubric;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Turns the evaluator's JSON into a report. The schema sent to the LLM is only a request, so everything is checked
 * again here: every criterion must be present with a whole score from 1 to 5. Criteria not in the rubric are ignored.
 */
final class ReportParser {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final int MAX_TEXT = 2000;
    private static final int MAX_POINTS = 6;
    private static final int MAX_QUESTIONS = 12;

    private ReportParser() {
    }

    static final class InvalidReportException extends Exception {
        InvalidReportException(String message) {
            super(message); // field names only, never candidate text: this is logged
        }
    }

    static EvaluationReport parse(String json, Rubric rubric) throws InvalidReportException {
        JsonNode root;
        try {
            root = JSON.readTree(json);
        } catch (JacksonException malformed) {
            throw new InvalidReportException("not JSON");
        }
        List<CriterionScore> criteria = new ArrayList<>();
        for (String key : rubric.keys()) {
            JsonNode node = root.path("criteria").path(key);
            criteria.add(new CriterionScore(key, score(node.path("score"), key), evidence(node.path("evidence")),
                    text(node, "feedback")));
        }
        List<QuestionReview> questions = new ArrayList<>();
        for (JsonNode node : root.path("questions")) {
            if (questions.size() < MAX_QUESTIONS) {
                questions.add(new QuestionReview(text(node, "question"), text(node, "answerSummary"),
                        points(node.path("strongPoints")), points(node.path("missingPoints")),
                        text(node, "strongerAnswerOutline")));
            }
        }
        return new EvaluationReport(text(root, "summary"), points(root.path("strengths")),
                points(root.path("improvements")), criteria, questions);
    }

    private static int score(JsonNode node, String key) throws InvalidReportException {
        if (!node.isIntegralNumber() || !node.canConvertToInt() || node.asInt() < 1 || node.asInt() > 5) {
            throw new InvalidReportException("score of " + key);
        }
        return node.asInt();
    }

    private static List<Evidence> evidence(JsonNode node) {
        List<Evidence> evidence = new ArrayList<>();
        for (JsonNode item : node) {
            String quote = item.path("quote").asString("").strip();
            if (!quote.isEmpty()) {
                evidence.add(new Evidence(item.path("turn").asInt(-1), quote));
            }
        }
        return evidence;
    }

    private static String text(JsonNode node, String field) throws InvalidReportException {
        String value = node.path(field).asString("").strip();
        if (value.isEmpty()) {
            throw new InvalidReportException("missing " + field);
        }
        return limited(value);
    }

    private static List<String> points(JsonNode node) {
        List<String> points = new ArrayList<>();
        for (JsonNode item : node) {
            String value = item.asString("").strip();
            if (!value.isEmpty() && points.size() < MAX_POINTS) {
                points.add(limited(value));
            }
        }
        return points;
    }

    private static String limited(String value) {
        return value.length() <= MAX_TEXT ? value : value.substring(0, MAX_TEXT - 1) + "…";
    }
}
