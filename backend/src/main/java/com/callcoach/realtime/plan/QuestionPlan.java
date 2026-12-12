package com.callcoach.realtime.plan;

import java.util.List;

/**
 * The planned topics for one interview, in order (ARCHITECTURE §3.2). Built once at session start and stored in
 * {@code interviews.question_plan}. The interviewer phrases each topic as a question in its own words.
 */
public record QuestionPlan(int version, List<String> topics) {

    public QuestionPlan {
        topics = List.copyOf(topics);
        if (topics.isEmpty()) {
            throw new IllegalArgumentException("A plan needs at least one topic");
        }
    }

    /** The topic for a question index; past the end, the interviewer is wrapping up. */
    public String topic(int questionIndex) {
        return questionIndex < topics.size() ? topics.get(questionIndex) : null;
    }

    public int size() {
        return topics.size();
    }
}
