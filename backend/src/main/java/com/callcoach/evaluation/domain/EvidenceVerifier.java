package com.callcoach.evaluation.domain;

import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

import com.callcoach.evaluation.domain.EvaluationReport.CriterionScore;
import com.callcoach.evaluation.domain.EvaluationReport.Evidence;

/**
 * Checks every evidence quote against what the candidate really said (FR-41). Case, punctuation and spacing are
 * ignored, words are not. A quote given with the wrong turn number gets the right one; a quote the candidate never
 * said is dropped, so a report never shows an invented quote.
 */
final class EvidenceVerifier {

    /** Shorter quotes ("yes", "I think") match almost anything and prove nothing. */
    private static final int MIN_WORDS = 3;

    /** @param problems quotes dropped, plus criteria scored above 1 that are left without any quote */
    record Verified(EvaluationReport report, int problems) {
    }

    private EvidenceVerifier() {
    }

    static Verified verify(EvaluationReport report, EvaluationInput input) {
        Map<Integer, String> spoken = new LinkedHashMap<>();
        input.candidateTurns().forEach(turn -> spoken.put(turn.seq(), normalise(turn.text())));
        int problems = 0;
        List<CriterionScore> criteria = new ArrayList<>();
        for (CriterionScore criterion : report.criteria()) {
            List<Evidence> kept = new ArrayList<>();
            for (Evidence evidence : criterion.evidence()) {
                Integer turn = turnOf(evidence, spoken);
                if (turn == null) {
                    problems++;
                } else {
                    kept.add(new Evidence(turn, evidence.quote()));
                }
            }
            if (kept.isEmpty() && criterion.score() > 1) {
                problems++;
            }
            criteria.add(new CriterionScore(criterion.key(), criterion.score(), kept, criterion.feedback()));
        }
        return new Verified(new EvaluationReport(report.summary(), report.strengths(), report.improvements(), criteria,
                report.questions()), problems);
    }

    private static Integer turnOf(Evidence evidence, Map<Integer, String> spoken) {
        String quote = normalise(evidence.quote());
        if (quote.strip().split(" ").length < MIN_WORDS) {
            return null;
        }
        if (spoken.getOrDefault(evidence.turnSeq(), "").contains(quote)) {
            return evidence.turnSeq();
        }
        return spoken.entrySet().stream().filter(turn -> turn.getValue().contains(quote)).map(Map.Entry::getKey)
                .findFirst().orElse(null);
    }

    /** Lower-case words separated by single spaces, with a space at both ends so that only whole words match. */
    private static String normalise(String text) {
        String words = Normalizer.normalize(text, Normalizer.Form.NFKC).toLowerCase(Locale.ROOT)
                .replaceAll("['’‘]", "")
                .replaceAll("[^\\p{L}\\p{M}\\p{N}]+", " ").strip();
        return " " + words + " ";
    }
}
