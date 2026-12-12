package com.callcoach.evaluation.rubric;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;
import java.util.Map;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import com.callcoach.interview.domain.InterviewType;

class RubricCatalogTest {

    private final RubricCatalog catalog = new RubricCatalog();

    @ParameterizedTest
    @EnumSource(InterviewType.class)
    void everyTypeHasARubricThatCanBeFoundByItsVersion(InterviewType type) {
        Rubric rubric = catalog.current(type);

        assertThat(rubric.type()).isEqualTo(type);
        assertThat(rubric.version()).isEqualTo(type.name().toLowerCase() + "-v1");
        assertThat(rubric.criteria()).hasSizeBetween(5, 6);
        assertThat(catalog.find(rubric.version())).contains(rubric);
    }

    /** Released keys are stored with every score and used by progress trends: a change here needs a new version. */
    @Test
    void releasedCriterionKeysStayStable() {
        assertThat(catalog.find("technical-v1").orElseThrow().keys()).containsExactly("technical_accuracy",
                "depth_of_understanding", "problem_solving", "communication", "trade_off_awareness");
        assertThat(catalog.find("system_design-v1").orElseThrow().keys()).containsExactly("requirements_clarification",
                "high_level_design", "data_modelling", "scalability_reliability", "trade_off_reasoning",
                "communication");
        assertThat(catalog.find("behavioural-v1").orElseThrow().keys()).containsExactly("structure_star",
                "specificity_ownership", "impact_results", "reflection_learning", "relevance");
        assertThat(catalog.find("hr-v1").orElseThrow().keys()).containsExactly("motivation_fit",
                "clarity_conciseness", "professionalism", "self_awareness", "candidate_questions");
    }

    @Test
    void anUnknownVersionIsNotFound() {
        assertThat(catalog.find("hr-v99")).isEmpty();
        assertThat(catalog.find(null)).isEmpty();
    }

    @Test
    void malformedRubricsAreRejected() {
        Map<String, Object> good = criterion("a", Map.of(1, "x", 3, "y", 5, "z"));
        assertRejected(Map.of("type", "TECHNICAL", "criteria", List.of(good)), "must have type HR");
        assertRejected(Map.of("type", "HR", "criteria", List.of()), "needs criteria");
        assertRejected(Map.of("type", "HR", "criteria", List.of(good, good)), "duplicate key");
        assertRejected(Map.of("type", "HR", "criteria", List.of(criterion("a", Map.of(1, "x", 5, "z")))), "anchors");
    }

    private static void assertRejected(Object yaml, String message) {
        assertThatThrownBy(() -> RubricCatalog.parse(yaml, InterviewType.HR, "hr-v9"))
                .isInstanceOf(IllegalStateException.class).hasMessageContaining(message);
    }

    private static Map<String, Object> criterion(String key, Map<Integer, String> anchors) {
        return Map.of("key", key, "label", "L", "description", "D", "anchors", anchors);
    }
}
