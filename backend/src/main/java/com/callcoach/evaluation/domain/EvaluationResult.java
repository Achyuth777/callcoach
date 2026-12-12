package com.callcoach.evaluation.domain;

import java.math.BigDecimal;

import com.callcoach.ai.llm.EvaluatorUsage;

public sealed interface EvaluationResult {

    /** Too little was said for a fair score; no LLM call was made. */
    record NotEnoughToEvaluate(int candidateWords) implements EvaluationResult {
    }

    record Completed(EvaluationReport report, BigDecimal overallScore, String rubricVersion, String promptVersion,
                     String model, EvaluatorUsage usage) implements EvaluationResult {
    }
}
