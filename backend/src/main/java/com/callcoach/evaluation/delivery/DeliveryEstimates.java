package com.callcoach.evaluation.delivery;

import java.math.BigDecimal;

/**
 * How the spoken answers sounded (FR-43). Estimates for self-reflection, never part of a score and never sent to the
 * LLM: they depend on the browser's speech recognition, which also tends to leave out "um" and "uh".
 *
 * @param answersMeasured          spoken answers long enough to measure
 * @param longPauses               null if it could not be measured
 * @param averageStartDelaySeconds time before starting to answer
 */
public record DeliveryEstimates(int answersMeasured, int wordsPerMinute, BigDecimal fillerWordsPerMinute,
                                Integer longPauses, BigDecimal averageStartDelaySeconds) {
}
