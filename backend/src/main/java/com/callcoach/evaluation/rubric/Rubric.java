package com.callcoach.evaluation.rubric;

import java.util.List;
import java.util.Map;

import com.callcoach.interview.domain.InterviewType;

/**
 * The fixed criteria for one interview type (FR-40, PRD §8).
 *
 * @param version recorded with every report, e.g. {@code behavioural-v1}
 */
public record Rubric(InterviewType type, String version, List<Criterion> criteria) {

    public Rubric {
        criteria = List.copyOf(criteria);
    }

    public List<String> keys() {
        return criteria.stream().map(Criterion::key).toList();
    }

    /**
     * @param key     stable: progress trends compare scores by it
     * @param anchors what scores 1, 3 and 5 look like
     */
    public record Criterion(String key, String label, String description, Map<Integer, String> anchors) {

        public Criterion {
            anchors = Map.copyOf(anchors);
        }
    }
}
