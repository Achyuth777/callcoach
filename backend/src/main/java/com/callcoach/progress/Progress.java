package com.callcoach.progress;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.callcoach.evaluation.rubric.Rubric.Criterion;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;

/**
 * A user's scores for one interview type over time.
 *
 * @param criteria   of the current rubric: what the trends show
 * @param interviews oldest first
 * @param focusAreas lowest first
 */
public record Progress(InterviewType type, List<Criterion> criteria, List<ScoredInterview> interviews,
                       List<FocusArea> focusAreas) {

    /**
     * @param seniority scores are relative to it, so two levels are not fully comparable
     * @param scores    by criterion key
     */
    public record ScoredInterview(UUID interviewId, Instant endedAt, String targetRole, Seniority seniority,
                                  BigDecimal overallScore, Map<String, Integer> scores) {
    }

    /** @param interviews how many interviews the average covers */
    public record FocusArea(Criterion criterion, BigDecimal averageScore, int interviews) {
    }
}
