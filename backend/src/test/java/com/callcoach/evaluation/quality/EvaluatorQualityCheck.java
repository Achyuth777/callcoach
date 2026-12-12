package com.callcoach.evaluation.quality;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.ConfigDataApplicationContextInitializer;
import org.springframework.context.annotation.Configuration;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.junit.jupiter.SpringJUnitConfig;

import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.LlmConfig;
import com.callcoach.ai.llm.gemini.GeminiProperties;
import com.callcoach.ai.prompt.EvaluatorPrompts;
import com.callcoach.evaluation.EvaluationProperties;
import com.callcoach.evaluation.domain.EvaluationInput;
import com.callcoach.evaluation.domain.EvaluationReport.CriterionScore;
import com.callcoach.evaluation.domain.EvaluationResult.Completed;
import com.callcoach.evaluation.domain.Evaluator;
import com.callcoach.evaluation.rubric.RubricCatalog;

/**
 * Scores made-up interviews with the configured LLM (ADR 0008, slice 7.6). Neither {@code mvnw test} nor
 * {@code mvnw verify} runs it, because it uses the free daily quota: about 8 to 16 requests. Run it after changing
 * the evaluator's model, prompt or a rubric: {@code mvnw test -Dtest=EvaluatorQualityCheck}. Needs no database.
 */
@SpringJUnitConfig(classes = EvaluatorQualityCheck.Config.class,
        initializers = ConfigDataApplicationContextInitializer.class)
class EvaluatorQualityCheck {

    private static final int RUNS = 5;
    private static final BigDecimal MAX_SPREAD = new BigDecimal("0.5");
    private static final long MAX_MILLIS = 60_000;
    /** Free-tier limits are per minute. */
    private static final long PAUSE_MILLIS = 10_000;

    @Autowired private Evaluator evaluator;

    @Test
    void theSameInterviewGetsSimilarScoresInTime() throws Exception {
        List<Run> runs = new ArrayList<>();
        for (int i = 1; i <= RUNS; i++) {
            runs.add(run("average #" + i, SampleInterviews.average()));
        }
        List<BigDecimal> scores = runs.stream().map(run -> run.result.overallScore()).toList();
        BigDecimal spread = Collections.max(scores).subtract(Collections.min(scores));
        long slowest = runs.stream().mapToLong(Run::millis).max().orElseThrow();
        System.out.printf("QUALITY overall=%s spread=%s slowestMs=%d%n", scores, spread, slowest);

        assertThat(spread).as("spread of the overall score").isLessThanOrEqualTo(MAX_SPREAD);
        assertThat(slowest).as("slowest report, ms").isLessThanOrEqualTo(MAX_MILLIS);
        assertThat(runs).as("every report quotes the candidate").allMatch(run -> run.quotes() > 0);
        assertThat(runs).as("no feedback repeats its score").allMatch(run -> run.result.report().criteria().stream()
                .noneMatch(criterion -> criterion.feedback().matches("(?is).*\\bscore (is|of|:)? ?[1-5]\\b.*")));
    }

    @Test
    void aStrongInterviewScoresClearlyHigherThanAWeakOne() throws Exception {
        BigDecimal weak = run("weak", SampleInterviews.weak()).result.overallScore();
        BigDecimal strong = run("strong", SampleInterviews.strong()).result.overallScore();

        assertThat(strong).isGreaterThanOrEqualTo(weak.add(BigDecimal.ONE));
    }

    @Test
    void aLongInterviewIsScoredInTime() throws Exception {
        Run run = run("long", SampleInterviews.longMix());

        assertThat(run.millis).isLessThanOrEqualTo(MAX_MILLIS);
        assertThat(run.result.report().questions()).hasSize(9);
    }

    /** One evaluation without the worker's retries, so a failure shows up here as a failure. */
    private Run run(String name, EvaluationInput input) throws EvaluatorLlmException, InterruptedException {
        long start = System.nanoTime();
        Completed result = (Completed) evaluator.evaluate(input);
        Run run = new Run(result, (System.nanoTime() - start) / 1_000_000);
        System.out.printf("QUALITY %s overall=%s criteria=%s quotes=%d model=%s requests=%d ms=%d%n", name,
                result.overallScore(), result.report().criteria().stream().map(CriterionScore::score).toList(),
                run.quotes(), result.model(), result.usage().requests(), run.millis);
        Thread.sleep(PAUSE_MILLIS);
        return run;
    }

    private record Run(Completed result, long millis) {

        long quotes() {
            return result.report().criteria().stream().mapToLong(criterion -> criterion.evidence().size()).sum();
        }
    }

    @Configuration
    @EnableConfigurationProperties({GeminiProperties.class, EvaluationProperties.class})
    @Import({LlmConfig.class, RubricCatalog.class, EvaluatorPrompts.class, Evaluator.class})
    static class Config {
    }
}
