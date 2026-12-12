package com.callcoach.evaluation.domain;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.catchThrowableOfType;

import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.EnumSource;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.llm.fake.FakeEvaluatorLlm;
import com.callcoach.ai.prompt.EvaluatorPrompts;
import com.callcoach.evaluation.EvaluationProperties;
import com.callcoach.evaluation.domain.EvaluationReport.Evidence;
import com.callcoach.evaluation.domain.EvaluationResult.Completed;
import com.callcoach.evaluation.domain.EvaluationResult.NotEnoughToEvaluate;
import com.callcoach.evaluation.rubric.RubricCatalog;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.domain.TranscriptTurn;

import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

class EvaluatorTest {

    private static final JsonMapper JSON = JsonMapper.builder().build();
    private static final String REAL_QUOTE = "I rolled back the release";

    private final RubricCatalog rubrics = new RubricCatalog();
    private final ScriptedLlm llm = new ScriptedLlm();

    @ParameterizedTest
    @EnumSource(InterviewType.class)
    void theFakeEvaluatorGivesAVerifiedReportForEveryType(InterviewType type) throws Exception {
        Completed result = (Completed) evaluator(new FakeEvaluatorLlm()).evaluate(input(type));

        assertThat(result.report().criteria()).extracting(EvaluationReport.CriterionScore::key)
                .containsExactlyElementsOf(rubrics.current(type).keys());
        assertThat(result.report().criteria()).allSatisfy(c -> assertThat(c.evidence()).hasSize(1));
        assertThat(result.rubricVersion()).isEqualTo(type.name().toLowerCase() + "-v1");
        assertThat(result.promptVersion()).isEqualTo("evaluator-v1");
        assertThat(result.usage().requests()).isEqualTo(1);
    }

    @Test
    void tooFewCandidateWordsMeansNoLlmCall() throws Exception {
        EvaluationInput input = new EvaluationInput(InterviewType.HR, "Nurse", Seniority.MID, Difficulty.STANDARD,
                List.of(turn(0, "INTERVIEWER", "word ".repeat(500)), turn(1, "CANDIDATE", "  word ".repeat(149)),
                        turn(2, "CANDIDATE", " ")));

        assertThat(evaluator(llm).evaluate(input)).isEqualTo(new NotEnoughToEvaluate(149));
        assertThat(llm.requests).isEmpty();
    }

    @Test
    void theOverallScoreIsTheAverageToOneDecimal() throws Exception {
        llm.reply(report(REAL_QUOTE, 1, 4, 4, 3, 3, 3)); // 17 / 5 = 3.4
        assertThat(completed().overallScore()).isEqualByComparingTo("3.4");
        llm.reply(report(REAL_QUOTE, 1, 5, 5, 5, 5, 5));
        assertThat(completed().overallScore()).hasToString("5.0");
    }

    @Test
    void quotesMatchDespiteCaseAndPunctuationAndAWrongTurnNumberIsCorrected() throws Exception {
        llm.reply(report("i rolled back, the RELEASE!", 99, 3, 3, 3, 3, 3));

        assertThat(completed().report().criteria().get(0).evidence())
                .containsExactly(new Evidence(1, "i rolled back, the RELEASE!"));
        assertThat(llm.requests).hasSize(1);
    }

    @Test
    void anInventedQuoteTriggersOneRetryAndIsThenDropped() throws Exception {
        llm.reply(report("I tripled the revenue", 1, 4, 4, 4, 4, 4));
        llm.reply(report("I tripled the revenue", 1, 4, 4, 4, 4, 4));
        Completed result = completed();

        assertThat(llm.requests).hasSize(2);
        assertThat(result.usage()).isEqualTo(new EvaluatorUsage(2, 200, 100));
        assertThat(result.report().criteria()).allSatisfy(c -> assertThat(c.evidence()).isEmpty());
    }

    @Test
    void interviewerWordsPartWordsAndTinyQuotesAreNotEvidence() throws Exception {
        for (String quote : List.of("Tell me about an outage", "rolled back the rel", "the release")) {
            llm.reply(report(quote, 1, 3, 3, 3, 3, 3));
            llm.reply(report(quote, 1, 3, 3, 3, 3, 3));
            assertThat(completed().report().criteria().get(0).evidence()).as(quote).isEmpty();
        }
    }

    @Test
    void theReportWithVerifiedQuotesWins() throws Exception {
        llm.reply(report("I tripled the revenue", 1, 5, 5, 5, 5, 5));
        llm.reply(report(REAL_QUOTE, 1, 3, 3, 3, 3, 3));

        assertThat(completed().overallScore()).isEqualByComparingTo("3.0");
    }

    @Test
    void aFailedRetryKeepsTheFirstUsableReport() throws Exception {
        llm.reply(report("I tripled the revenue", 1, 4, 4, 4, 4, 4));
        llm.fail("RATE_LIMITED", true);
        Completed result = completed();

        assertThat(result.overallScore()).isEqualByComparingTo("4.0");
        assertThat(result.usage().requests()).isEqualTo(2);
    }

    @Test
    void aReportWithAMissingOrImpossibleScoreIsAskedForAgain() throws Exception {
        llm.reply("{\"criteria\":{}}");
        llm.reply(report(REAL_QUOTE, 1, 3, 3, 3, 3, 3));
        assertThat(completed().overallScore()).isEqualByComparingTo("3.0");

        llm.reply(report(REAL_QUOTE, 1, 6, 3, 3, 3, 3));
        llm.reply("not json");
        EvaluatorLlmException failure = catchThrowableOfType(EvaluatorLlmException.class, this::completed);
        assertThat(failure.reason()).isEqualTo("INVALID_REPORT");
        assertThat(failure.retryable()).isTrue();
        assertThat(failure.usage().requests()).isEqualTo(2);
    }

    @Test
    void anLlmFailureIsPassedOn() {
        llm.fail("NOT_CONFIGURED", false);
        EvaluatorLlmException failure = catchThrowableOfType(EvaluatorLlmException.class, this::completed);

        assertThat(failure.reason()).isEqualTo("NOT_CONFIGURED");
        assertThat(failure.retryable()).isFalse();
    }

    private Completed completed() throws EvaluatorLlmException {
        return (Completed) evaluator(llm).evaluate(input(InterviewType.BEHAVIOURAL));
    }

    private Evaluator evaluator(EvaluatorLlm evaluatorLlm) {
        return new Evaluator(rubrics, new EvaluatorPrompts(), evaluatorLlm,
                new EvaluationProperties(150, 8192, 0.0, Duration.ofSeconds(5), null));
    }

    private static EvaluationInput input(InterviewType type) {
        return new EvaluationInput(type, "Backend engineer", Seniority.MID, Difficulty.STANDARD, List.of(
                turn(0, "INTERVIEWER", "Tell me about an outage you handled."),
                turn(1, "CANDIDATE", "Well, I rolled back the release. " + "Then we looked at the logs. ".repeat(30)),
                turn(2, "INTERVIEWER", "What did you learn?"),
                turn(3, "CANDIDATE", "That we need better alerts before every deployment.")));
    }

    private static TranscriptTurn turn(int seq, String speaker, String text) {
        return new TranscriptTurn(seq, speaker, text, null);
    }

    /** A behavioural report with the same quote for every criterion. */
    private String report(String quote, int turn, int... scores) {
        ObjectNode report = JSON.createObjectNode().put("summary", "Summary.");
        report.putArray("strengths").add("Strength.");
        report.putArray("improvements").add("Improvement.");
        report.putArray("questions");
        ObjectNode criteria = report.putObject("criteria");
        List<String> keys = rubrics.current(InterviewType.BEHAVIOURAL).keys();
        for (int i = 0; i < keys.size(); i++) {
            ObjectNode criterion = criteria.putObject(keys.get(i)).put("score", scores[i]).put("feedback", "Feedback.");
            criterion.putArray("evidence").addObject().put("turn", turn).put("quote", quote);
        }
        return report.toString();
    }

    private static final class ScriptedLlm implements EvaluatorLlm {

        private final Deque<Object> script = new ArrayDeque<>();
        private final List<EvaluatorRequest> requests = new ArrayList<>();

        void reply(String json) {
            script.add(new EvaluatorReply(json, "scripted", new EvaluatorUsage(1, 100, 50)));
        }

        void fail(String reason, boolean retryable) {
            script.add(new EvaluatorLlmException(reason, retryable, new EvaluatorUsage(1, 0, 0)));
        }

        @Override
        public EvaluatorReply evaluate(EvaluatorRequest request) throws EvaluatorLlmException {
            requests.add(request);
            Object next = script.remove();
            if (next instanceof EvaluatorLlmException failure) {
                throw failure;
            }
            return (EvaluatorReply) next;
        }

        @Override
        public String provider() {
            return "SCRIPTED";
        }
    }
}
