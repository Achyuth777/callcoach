package com.callcoach.evaluation.domain;

import java.util.List;

/** A validated report: one score for every rubric criterion, in rubric order (FR-40 to FR-42). */
public record EvaluationReport(String summary, List<String> strengths, List<String> improvements,
                               List<CriterionScore> criteria, List<QuestionReview> questions) {

    public EvaluationReport {
        strengths = List.copyOf(strengths);
        improvements = List.copyOf(improvements);
        criteria = List.copyOf(criteria);
        questions = List.copyOf(questions);
    }

    /** @param evidence may be empty: nothing relevant was said, or no quote could be verified */
    public record CriterionScore(String key, int score, List<Evidence> evidence, String feedback) {

        public CriterionScore {
            evidence = List.copyOf(evidence);
        }
    }

    /** @param turnSeq the candidate turn ({@code interview_turns.seq}) the quote comes from */
    public record Evidence(int turnSeq, String quote) {
    }

    public record QuestionReview(String question, String answerSummary, List<String> strongPoints,
                                 List<String> missingPoints, String strongerAnswerOutline) {

        public QuestionReview {
            strongPoints = List.copyOf(strongPoints);
            missingPoints = List.copyOf(missingPoints);
        }
    }
}
