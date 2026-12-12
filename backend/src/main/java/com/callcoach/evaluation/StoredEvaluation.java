package com.callcoach.evaluation;

import java.math.BigDecimal;
import java.time.Instant;

import com.callcoach.evaluation.delivery.DeliveryEstimates;
import com.callcoach.evaluation.domain.EvaluationReport;

/**
 * The report fields are null unless the status is COMPLETED.
 *
 * @param delivery     also null if too little was spoken
 * @param waitingUntil when a PENDING evaluation goes on because the LLM's daily quota is used up; otherwise null
 */
public record StoredEvaluation(EvaluationStatus status, EvaluationReport report, BigDecimal overallScore,
                               String rubricVersion, DeliveryEstimates delivery, Instant waitingUntil) {
}
