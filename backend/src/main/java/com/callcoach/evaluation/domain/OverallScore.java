package com.callcoach.evaluation.domain;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;

/** The overall score is computed here, never by the LLM: the plain average of the criteria, to one decimal. */
final class OverallScore {

    private OverallScore() {
    }

    static BigDecimal of(List<EvaluationReport.CriterionScore> criteria) {
        if (criteria.isEmpty()) {
            throw new IllegalArgumentException("No criteria to average");
        }
        int sum = criteria.stream().mapToInt(EvaluationReport.CriterionScore::score).sum();
        return BigDecimal.valueOf(sum).divide(BigDecimal.valueOf(criteria.size()), 1, RoundingMode.HALF_UP);
    }
}
