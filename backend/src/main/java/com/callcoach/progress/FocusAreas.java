package com.callcoach.progress;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Comparator;
import java.util.List;
import java.util.Objects;

import com.callcoach.evaluation.rubric.Rubric.Criterion;
import com.callcoach.progress.Progress.FocusArea;
import com.callcoach.progress.Progress.ScoredInterview;

/** FR-52: the criteria with the lowest average score over the latest interviews of a type. */
final class FocusAreas {

    static final int MAX_AREAS = 3;
    static final int LATEST_INTERVIEWS = 5;
    private static final BigDecimal TOP_SCORE = BigDecimal.valueOf(5);

    private FocusAreas() {
    }

    /** @param interviews oldest first. Ties keep the rubric's order; a criterion with only top scores is left out. */
    static List<FocusArea> of(List<Criterion> criteria, List<ScoredInterview> interviews) {
        List<ScoredInterview> latest =
                interviews.subList(Math.max(0, interviews.size() - LATEST_INTERVIEWS), interviews.size());
        return criteria.stream()
                .map(criterion -> average(criterion, latest))
                .filter(Objects::nonNull)
                .filter(area -> area.averageScore().compareTo(TOP_SCORE) < 0)
                .sorted(Comparator.comparing(FocusArea::averageScore))
                .limit(MAX_AREAS)
                .toList();
    }

    private static FocusArea average(Criterion criterion, List<ScoredInterview> interviews) {
        List<Integer> scores = interviews.stream()
                .map(interview -> interview.scores().get(criterion.key())).filter(Objects::nonNull).toList();
        if (scores.isEmpty()) {
            return null; // added in a newer rubric version than these interviews
        }
        int sum = scores.stream().mapToInt(Integer::intValue).sum();
        return new FocusArea(criterion,
                BigDecimal.valueOf(sum).divide(BigDecimal.valueOf(scores.size()), 1, RoundingMode.HALF_UP),
                scores.size());
    }
}
