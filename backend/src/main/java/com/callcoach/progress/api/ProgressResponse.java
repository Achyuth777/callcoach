package com.callcoach.progress.api;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import com.callcoach.evaluation.rubric.Rubric;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.progress.Progress;

import io.swagger.v3.oas.annotations.media.Schema;

/** Trends and focus areas for one interview type. Interviews are oldest first, focus areas lowest first. */
public record ProgressResponse(InterviewType type, List<Criterion> criteria, List<ScoredInterview> interviews,
                               List<FocusArea> focusAreas) {

    @Schema(name = "ProgressCriterion")
    public record Criterion(String key, String label, String description) {

        static Criterion of(Rubric.Criterion criterion) {
            return new Criterion(criterion.key(), criterion.label(), criterion.description());
        }
    }

    @Schema(name = "ProgressInterview")
    public record ScoredInterview(UUID interviewId, Instant endedAt, String targetRole, Seniority seniority,
                                  BigDecimal overallScore,
                                  @Schema(description = "By criterion key") Map<String, Integer> scores) {
    }

    @Schema(name = "ProgressFocusArea")
    public record FocusArea(Criterion criterion, BigDecimal averageScore, int interviews) {
    }

    static ProgressResponse of(Progress progress) {
        return new ProgressResponse(progress.type(),
                progress.criteria().stream().map(Criterion::of).toList(),
                progress.interviews().stream().map(i -> new ScoredInterview(i.interviewId(), i.endedAt(),
                        i.targetRole(), i.seniority(), i.overallScore(), i.scores())).toList(),
                progress.focusAreas().stream().map(area -> new FocusArea(Criterion.of(area.criterion()),
                        area.averageScore(), area.interviews())).toList());
    }
}
