package com.callcoach.realtime.plan;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.UUID;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.EnumSource;

import com.callcoach.interview.domain.InterviewType;

class QuestionPlannerTest {

    private final QuestionPlanner planner = new QuestionPlanner();

    @ParameterizedTest
    @CsvSource({"10,3", "20,5", "30,7", "45,10"})
    void longerInterviewsGetMoreTopics(int minutes, int topics) {
        assertThat(QuestionPlanner.topicCount(minutes)).isEqualTo(topics);
    }

    @ParameterizedTest
    @EnumSource(InterviewType.class)
    void everyTypeStartsWithItsOpeningTopicAndHasNoRepeats(InterviewType type) {
        QuestionPlan plan = planner.plan(UUID.randomUUID(), type, 30);
        QuestionPlan other = planner.plan(UUID.randomUUID(), type, 10);

        assertThat(plan.topics()).doesNotHaveDuplicates();
        assertThat(plan.topics().get(0)).isEqualTo(other.topics().get(0));
        assertThat(plan.version()).isEqualTo(1);
    }

    @Test
    void theSameInterviewAlwaysGetsTheSamePlan() {
        UUID id = UUID.randomUUID();
        assertThat(planner.plan(id, InterviewType.BEHAVIOURAL, 20))
                .isEqualTo(planner.plan(id, InterviewType.BEHAVIOURAL, 20));
    }

    @Test
    void systemDesignKeepsItsStagesInOrder() {
        QuestionPlan plan = planner.plan(UUID.randomUUID(), InterviewType.SYSTEM_DESIGN, 20);
        assertThat(plan.topics()).hasSize(5);
        assertThat(plan.topics().get(1)).startsWith("Scale estimates");
    }

    @Test
    void aPlanNeverAsksForMoreTopicsThanTheBankHas() {
        assertThat(planner.plan(UUID.randomUUID(), InterviewType.SYSTEM_DESIGN, 45).size()).isEqualTo(8);
        assertThat(planner.plan(UUID.randomUUID(), InterviewType.HR, 45).topic(10)).isNull();
    }
}
