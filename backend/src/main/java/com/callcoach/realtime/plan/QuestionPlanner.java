package com.callcoach.realtime.plan;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumMap;
import java.util.List;
import java.util.Map;
import java.util.Random;
import java.util.UUID;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import com.callcoach.interview.domain.InterviewType;

/**
 * Builds the question plan from the topic bank {@code prompts/interviewer/v1/topics.yaml}: the type's first topic,
 * then topics chosen per interview. The choice is seeded by the interview id, so a resumed session rebuilds the same
 * plan and tests are repeatable. No LLM call: the plan costs nothing and the interviewer adapts each topic to the
 * role and seniority.
 */
@Component
public class QuestionPlanner {

    static final int PLAN_VERSION = 1;
    private static final String BANK = "prompts/interviewer/v1/topics.yaml";

    private final Map<InterviewType, List<String>> bank;

    public QuestionPlanner() {
        this.bank = load();
    }

    public QuestionPlan plan(UUID interviewId, InterviewType type, int durationMinutes) {
        List<String> topics = bank.get(type);
        int count = Math.min(topics.size(), topicCount(durationMinutes));
        if (type == InterviewType.SYSTEM_DESIGN) {
            return new QuestionPlan(PLAN_VERSION, topics.subList(0, count)); // stages of one design: keep the order
        }
        List<String> rest = new ArrayList<>(topics.subList(1, topics.size()));
        Collections.shuffle(rest, new Random(interviewId.getMostSignificantBits() ^ interviewId.getLeastSignificantBits()));
        List<String> chosen = new ArrayList<>(count);
        chosen.add(topics.get(0));
        chosen.addAll(rest.subList(0, count - 1));
        return new QuestionPlan(PLAN_VERSION, chosen);
    }

    /**
     * About one main topic per five minutes, plus one, with follow-ups filling the rest:
     * 10 min → 3, 20 → 5, 30 → 7, 45 → 10.
     */
    static int topicCount(int durationMinutes) {
        return Math.max(2, durationMinutes / 5 + 1);
    }

    private static Map<InterviewType, List<String>> load() {
        Map<InterviewType, List<String>> result = new EnumMap<>(InterviewType.class);
        try (InputStream in = new ClassPathResource(BANK).getInputStream()) {
            Map<String, Object> raw = new Yaml(new SafeConstructor(new LoaderOptions())).load(in);
            for (InterviewType type : InterviewType.values()) {
                if (!(raw.get(type.name()) instanceof List<?> list) || list.size() < 2
                        || !list.stream().allMatch(item -> item instanceof String s && !s.isBlank())) {
                    throw new IllegalStateException(BANK + ": " + type + " needs a list of at least two topics");
                }
                result.put(type, list.stream().map(String.class::cast).toList());
            }
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read " + BANK, e);
        }
        return result;
    }
}
