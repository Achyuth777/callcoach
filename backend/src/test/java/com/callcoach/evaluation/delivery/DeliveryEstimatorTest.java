package com.callcoach.evaluation.delivery;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.List;

import org.junit.jupiter.api.Test;

class DeliveryEstimatorTest {

    @Test
    void poolsTheMeasuredAnswers() {
        // 60 words in 20 s and 100 words in 40 s: 160 words a minute, not the average of 180 and 150.
        assertThat(DeliveryEstimator.estimate(List.of(
                new SpokenAnswer("word ".repeat(60), 1_000, 20_000, 1),
                new SpokenAnswer("word ".repeat(100), 2_500, 40_000, 2))))
                .contains(new DeliveryEstimates(2, 160, new BigDecimal("0.0"), 3, new BigDecimal("1.8")));
    }

    @Test
    void countsClearFillersOnly() {
        String text = "Um, I actually, you know, like databases. Uh hmm the umbrella error, so it is kind of hard. I mean it.";
        DeliveryEstimates estimates = DeliveryEstimator.estimate(List.of(new SpokenAnswer(text, 0, 30_000, null)))
                .orElseThrow();

        assertThat(estimates.fillerWordsPerMinute()).isEqualByComparingTo("12.0"); // um, actually, you know, uh, hmm, I mean
    }

    @Test
    void unmeasuredPausesAreNotReportedAsZero() {
        assertThat(DeliveryEstimator.estimate(List.of(new SpokenAnswer("word ".repeat(60), 0, 20_000, null)))
                .orElseThrow().longPauses()).isNull();
        assertThat(DeliveryEstimator.estimate(List.of(new SpokenAnswer("word ".repeat(60), 0, 20_000, 0)))
                .orElseThrow().longPauses()).isZero();
    }

    @Test
    void shortAnswersAndTooLittleSpeechAreNotMeasured() {
        assertThat(DeliveryEstimator.estimate(List.of())).isEmpty();
        assertThat(DeliveryEstimator.estimate(List.of(new SpokenAnswer("word ".repeat(40), 0, 19_999, 0)))).isEmpty();
        assertThat(DeliveryEstimator.estimate(List.of(
                new SpokenAnswer("word ".repeat(60), 0, 20_000, 0),
                new SpokenAnswer("Yes, sure.", 9_000, 300, 0),
                new SpokenAnswer("word ".repeat(9), 9_000, 60_000, 5))).orElseThrow())
                .isEqualTo(new DeliveryEstimates(1, 180, new BigDecimal("0.0"), 0, new BigDecimal("0.0")));
    }
}
