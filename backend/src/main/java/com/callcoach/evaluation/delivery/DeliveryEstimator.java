package com.callcoach.evaluation.delivery;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import java.util.Optional;
import java.util.regex.Pattern;

/** Computes {@link DeliveryEstimates}. Short answers are left out: their pace is mostly recognition delay. */
public final class DeliveryEstimator {

    private static final int MIN_ANSWER_WORDS = 10;
    private static final int MIN_ANSWER_MS = 5_000;
    private static final int MIN_TOTAL_MS = 20_000;

    /** Words that are nearly always fillers. "Like", "so", "kind of" are often real words, so they are not counted. */
    private static final Pattern FILLERS = Pattern.compile(
            "\\b(?:u+m+|u+h+m*|e+r+m+|e+r+|h+m+|you know|i mean|basically|actually|literally)\\b",
            Pattern.CASE_INSENSITIVE);

    private DeliveryEstimator() {
    }

    /** Empty if too little was spoken to say anything useful, for example when answers were typed. */
    public static Optional<DeliveryEstimates> estimate(List<SpokenAnswer> answers) {
        List<SpokenAnswer> measured = answers.stream()
                .filter(a -> a.speechMs() >= MIN_ANSWER_MS && a.words() >= MIN_ANSWER_WORDS)
                .toList();
        long speechMs = measured.stream().mapToLong(SpokenAnswer::speechMs).sum();
        if (speechMs < MIN_TOTAL_MS) {
            return Optional.empty();
        }
        double minutes = speechMs / 60_000.0;
        long words = measured.stream().mapToLong(SpokenAnswer::words).sum();
        long fillers = measured.stream().mapToLong(a -> FILLERS.matcher(a.text()).results().count()).sum();
        List<Integer> pauses = measured.stream().map(SpokenAnswer::longPauses).filter(p -> p != null).toList();
        double startDelayMs = measured.stream().mapToInt(SpokenAnswer::startDelayMs).average().orElseThrow();
        return Optional.of(new DeliveryEstimates(measured.size(), (int) Math.round(words / minutes),
                oneDecimal(fillers / minutes),
                pauses.isEmpty() ? null : pauses.stream().mapToInt(Integer::intValue).sum(),
                oneDecimal(startDelayMs / 1000)));
    }

    private static BigDecimal oneDecimal(double value) {
        return BigDecimal.valueOf(value).setScale(1, RoundingMode.HALF_UP);
    }
}
