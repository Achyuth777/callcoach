package com.callcoach.evaluation.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.Comparator;
import java.util.List;

import com.callcoach.evaluation.EvaluationStatus;
import com.callcoach.evaluation.StoredEvaluation;
import com.callcoach.evaluation.delivery.DeliveryEstimates;
import com.callcoach.evaluation.domain.EvaluationReport;
import com.callcoach.evaluation.rubric.Rubric;

import io.swagger.v3.oas.annotations.media.Schema;

/**
 * @param report       null unless the status is COMPLETED
 * @param waitingUntil set while a PENDING report waits for the daily AI quota to reset
 */
public record EvaluationResponse(EvaluationStatus status,
                                 @Schema(types = {"object", "null"}) Report report,
                                 @Schema(types = {"string", "null"}, format = "date-time") Instant waitingUntil) {

    /** @param deliveryEstimates estimates from speech timing, not part of the score; null if too little was spoken */
    @Schema(name = "EvaluationReport")
    public record Report(BigDecimal overallScore, String summary, List<String> strengths, List<String> improvements,
                         List<Criterion> criteria, List<Question> questions,
                         @Schema(types = {"object", "null"}) Delivery deliveryEstimates, String rubricVersion) {
    }

    /** @param longPauses null if not measured: the pause setting ended answers before a pause could get that long */
    @Schema(name = "DeliveryEstimates")
    public record Delivery(int answersMeasured, int wordsPerMinute, BigDecimal fillerWordsPerMinute,
                           @Schema(types = {"integer", "null"}) Integer longPauses,
                           BigDecimal averageStartDelaySeconds) {
    }

    /** @param evidence may be empty: no quote could be verified, or nothing relevant was said */
    @Schema(name = "EvaluationCriterion")
    public record Criterion(String key, String label, String description, int score, List<Evidence> evidence,
                            String feedback) {
    }

    /** @param turnSeq {@code seq} of the transcript turn */
    @Schema(name = "EvaluationEvidence")
    public record Evidence(int turnSeq, String quote) {
    }

    @Schema(name = "EvaluationQuestion")
    public record Question(String question, String answerSummary, List<String> strongPoints,
                           List<String> missingPoints, String strongerAnswerOutline) {
    }

    static EvaluationResponse withoutReport(StoredEvaluation stored) {
        return new EvaluationResponse(stored.status(), null, stored.waitingUntil());
    }

    static EvaluationResponse of(StoredEvaluation stored, Rubric rubric) {
        EvaluationReport report = stored.report();
        List<String> order = rubric.keys();
        List<Criterion> criteria = report.criteria().stream()
                .sorted(Comparator.comparingInt(score -> order.indexOf(score.key())))
                .map(score -> criterion(score, rubric))
                .toList();
        List<Question> questions = report.questions().stream()
                .map(q -> new Question(q.question(), q.answerSummary(), q.strongPoints(), q.missingPoints(),
                        q.strongerAnswerOutline()))
                .toList();
        return new EvaluationResponse(stored.status(), new Report(stored.overallScore(), report.summary(),
                report.strengths(), report.improvements(), criteria, questions, delivery(stored.delivery()),
                stored.rubricVersion()), null);
    }

    private static Delivery delivery(DeliveryEstimates d) {
        return d == null ? null : new Delivery(d.answersMeasured(), d.wordsPerMinute(), d.fillerWordsPerMinute(),
                d.longPauses(), d.averageStartDelaySeconds());
    }

    private static Criterion criterion(EvaluationReport.CriterionScore score, Rubric rubric) {
        Rubric.Criterion definition = rubric.criteria().stream().filter(c -> c.key().equals(score.key())).findFirst()
                .orElseThrow(() -> new IllegalStateException(
                        "Rubric " + rubric.version() + " no longer has " + score.key()));
        return new Criterion(score.key(), definition.label(), definition.description(), score.score(),
                score.evidence().stream().map(e -> new Evidence(e.turnSeq(), e.quote())).toList(), score.feedback());
    }
}
