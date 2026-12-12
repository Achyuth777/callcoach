package com.callcoach.ai.llm;

import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import com.callcoach.ai.llm.fake.FakeEvaluatorLlm;
import com.callcoach.ai.llm.fake.FakeInterviewerLlm;
import com.callcoach.ai.llm.gemini.GeminiEvaluatorLlm;
import com.callcoach.ai.llm.gemini.GeminiInterviewerLlm;
import com.callcoach.ai.llm.gemini.GeminiProperties;
import com.callcoach.evaluation.EvaluationProperties;

/** Chooses the interviewer and evaluator LLMs from {@code callcoach.llm.provider}. */
@Configuration
public class LlmConfig {

    @Bean
    @ConditionalOnProperty(name = "callcoach.llm.provider", havingValue = "gemini", matchIfMissing = true)
    public InterviewerLlm geminiInterviewerLlm(GeminiProperties properties) {
        return new GeminiInterviewerLlm(properties);
    }

    @Bean
    @ConditionalOnProperty(name = "callcoach.llm.provider", havingValue = "fake")
    public InterviewerLlm fakeInterviewerLlm() {
        return new FakeInterviewerLlm();
    }

    @Bean
    @ConditionalOnProperty(name = "callcoach.llm.provider", havingValue = "gemini", matchIfMissing = true)
    public EvaluatorLlm geminiEvaluatorLlm(GeminiProperties properties, EvaluationProperties evaluation) {
        return new GeminiEvaluatorLlm(properties, evaluation.requestTimeout());
    }

    @Bean
    @ConditionalOnProperty(name = "callcoach.llm.provider", havingValue = "fake")
    public EvaluatorLlm fakeEvaluatorLlm() {
        return new FakeEvaluatorLlm();
    }
}
