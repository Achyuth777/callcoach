package com.callcoach.evaluation;

import static org.assertj.core.api.Assertions.assertThat;
import static org.hamcrest.Matchers.contains;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.time.Clock;
import java.time.Duration;
import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Primary;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.callcoach.ai.llm.EvaluatorLlm;
import com.callcoach.ai.llm.EvaluatorLlmException;
import com.callcoach.ai.llm.EvaluatorReply;
import com.callcoach.ai.llm.EvaluatorRequest;
import com.callcoach.ai.llm.EvaluatorUsage;
import com.callcoach.ai.llm.fake.FakeEvaluatorLlm;
import com.callcoach.common.config.ConsentProperties;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.realtime.session.JdbcSessionStore;
import com.callcoach.support.TestBrowser;
import com.callcoach.usage.QuotaDay;
import com.jayway.jsonpath.JsonPath;

/** From a finished interview to its report. The tests run the worker themselves (see config/application.yml). */
@SpringBootTest(properties = "callcoach.llm.provider=fake")
@AutoConfigureMockMvc
class EvaluationFlowIT {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private InterviewService interviews;
    @Autowired private JdbcSessionStore sessions;
    @Autowired private EvaluationWorker worker;
    @Autowired private EvaluationStore store;
    @Autowired private SwitchableLlm llm;

    private TestBrowser browser;
    private String email;

    @BeforeEach
    void signUp() throws Exception {
        llm.failure = null;
        llm.duringCall = () -> { };
        browser = new TestBrowser(mvc);
        email = browser.signUp(consent.currentVersion());
    }

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void aFinishedInterviewGetsAReport() throws Exception {
        UUID id = finishedInterview(40);
        evaluation(id).andExpect(status().isOk()).andExpect(jsonPath("$.status").value("PENDING"))
                .andExpect(jsonPath("$.report").isEmpty());

        assertThat(worker.runNext()).isTrue();

        evaluation(id).andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.report.overallScore").value(2.8)) // 2, 3, 4, 2, 3
                .andExpect(jsonPath("$.report.rubricVersion").value("hr-v1"))
                .andExpect(jsonPath("$.report.summary").isNotEmpty())
                .andExpect(jsonPath("$.report.strengths[0]").isNotEmpty())
                .andExpect(jsonPath("$.report.criteria[*].key").value(contains("motivation_fit",
                        "clarity_conciseness", "professionalism", "self_awareness", "candidate_questions")))
                .andExpect(jsonPath("$.report.criteria[0].label").isNotEmpty())
                .andExpect(jsonPath("$.report.criteria[0].evidence[0].turnSeq").value(1))
                .andExpect(jsonPath("$.report.criteria[0].evidence[0].quote").isNotEmpty())
                .andExpect(jsonPath("$.report.questions[0].question").value("Why this role?"));
        assertThat(requestsRecorded(id)).isEqualTo(1);
        assertThat(worker.runNext()).isFalse();
    }

    @Test
    void spokenAnswersAddDeliveryEstimatesAndTypedOnesDoNot() throws Exception {
        UUID id = finishedInterview(40); // 240 words
        worker.runNext();
        evaluation(id).andExpect(jsonPath("$.report.summary").isNotEmpty())
                .andExpect(jsonPath("$.report.deliveryEstimates").isEmpty());

        jdbc.update("UPDATE interview_turns SET start_delay_ms = 1500, duration_ms = 120000 "
                + "WHERE interview_id = ? AND speaker = 'CANDIDATE'", id);
        evaluation(id).andExpect(jsonPath("$.report.deliveryEstimates.wordsPerMinute").value(120))
                .andExpect(jsonPath("$.report.deliveryEstimates.answersMeasured").value(1))
                .andExpect(jsonPath("$.report.deliveryEstimates.averageStartDelaySeconds").value(1.5))
                .andExpect(jsonPath("$.report.deliveryEstimates.longPauses").isEmpty());
    }

    @Test
    void aShortInterviewIsNotScored() throws Exception {
        UUID id = finishedInterview(2);
        worker.runNext();

        evaluation(id).andExpect(jsonPath("$.status").value("NOT_ENOUGH_TO_EVALUATE"));
        assertThat(requestsRecorded(id)).isZero();
        retry(id).andExpect(status().isConflict());
    }

    @Test
    void temporaryFailuresAreRetriedLaterAndThenGiveUpUntilTheUserRetries() throws Exception {
        UUID id = finishedInterview(40);
        llm.failure = new EvaluatorLlmException("RATE_LIMITED", true, new EvaluatorUsage(2, 0, 0));

        for (int attempt = 1; attempt <= 2; attempt++) {
            assertThat(worker.runNext()).isTrue();
            evaluation(id).andExpect(jsonPath("$.status").value("PENDING"));
            assertThat(worker.runNext()).as("waits before attempt " + (attempt + 1)).isFalse();
            jdbc.update("UPDATE evaluations SET next_attempt_at = now() WHERE interview_id = ?", id);
        }
        worker.runNext();
        evaluation(id).andExpect(jsonPath("$.status").value("FAILED")).andExpect(jsonPath("$.error_code").doesNotExist());
        assertThat(requestsRecorded(id)).isEqualTo(6);

        llm.failure = null;
        retry(id).andExpect(status().isAccepted());
        worker.runNext();
        evaluation(id).andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    @Test
    @DirtiesContext // the budget remembers until midnight that the quota is gone
    void aUsedUpDailyQuotaPostponesTheReportWithoutUsingUpItsAttempts() throws Exception {
        UUID id = finishedInterview(40);
        llm.failure = new EvaluatorLlmException("DAILY_QUOTA", true, new EvaluatorUsage(2, 0, 0));
        for (int day = 0; day < 4; day++) { // more than max-attempts
            assertThat(worker.runNext()).isTrue();
            evaluation(id).andExpect(jsonPath("$.status").value("PENDING"))
                    .andExpect(jsonPath("$.waitingUntil").value(QuotaDay.current(Clock.systemUTC()).resetsAt().toString()));
            assertThat(worker.runNext()).isFalse();
            jdbc.update("UPDATE evaluations SET next_attempt_at = now() WHERE interview_id = ?", id);
        }
        llm.failure = null;
        worker.runNext();
        evaluation(id).andExpect(jsonPath("$.status").value("COMPLETED"))
                .andExpect(jsonPath("$.waitingUntil").isEmpty());
    }

    @Test
    void aPermanentFailureIsNotRepeatedAndManualRetriesAreLimited() throws Exception {
        UUID id = finishedInterview(40);
        llm.failure = new EvaluatorLlmException("NOT_CONFIGURED", false, EvaluatorUsage.NONE);
        worker.runNext();
        evaluation(id).andExpect(jsonPath("$.status").value("FAILED"));

        for (int i = 0; i < 5; i++) {
            retry(id).andExpect(status().isAccepted());
            worker.runNext();
        }
        retry(id).andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
    }

    @Test
    void aLostWorkerIsReplacedAndCannotOverwriteTheResult() throws Exception {
        UUID id = finishedInterview(40);
        EvaluationJob lost = store.claimNext(Duration.ofMinutes(5), 3).orElseThrow();
        assertThat(worker.runNext()).as("the lease is respected").isFalse();

        expireLease(id);
        worker.runNext();
        assertThat(store.failed(lost, "TIMEOUT", null, "FAKE", EvaluatorUsage.NONE)).isFalse();
        evaluation(id).andExpect(jsonPath("$.status").value("COMPLETED"));
    }

    @Test
    void anEvaluationThatKeepsLosingItsWorkerFails() throws Exception {
        UUID id = finishedInterview(40);
        for (int i = 0; i < 3; i++) {
            store.claimNext(Duration.ofMinutes(5), 3).orElseThrow();
            expireLease(id);
        }
        assertThat(worker.runNext()).isFalse();
        evaluation(id).andExpect(jsonPath("$.status").value("FAILED"));
    }

    @Test
    void deletingTheInterviewDuringItsEvaluationIsSafe() throws Exception {
        UUID id = finishedInterview(40);
        llm.duringCall = () -> browser.mutate(delete("/api/v1/interviews/" + id), null)
                .andExpect(status().isNoContent());

        assertThat(worker.runNext()).isTrue();

        assertThat(jdbc.queryForObject("SELECT count(*) FROM evaluations WHERE interview_id = ?", Integer.class, id))
                .isZero();
        evaluation(id).andExpect(status().isNotFound());
    }

    @Test
    void reportsArePrivateAndOnlyExistForEndedInterviews() throws Exception {
        UUID id = finishedInterview(40);
        TestBrowser stranger = new TestBrowser(mvc);
        stranger.signUp(consent.currentVersion());
        stranger.perform(get(path(id))).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("Interview not found"));
        stranger.mutate(post(path(id) + "/retry"), null).andExpect(status().isNotFound());
        new TestBrowser(mvc).perform(get(path(id))).andExpect(status().isUnauthorized());

        evaluation(createInterview()).andExpect(status().isNotFound())
                .andExpect(jsonPath("$.title").value("No report"));
        retry(id).andExpect(status().isConflict());
    }

    private UUID finishedInterview(int sentences) throws Exception {
        UUID id = createInterview();
        interviews.start(jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email), id, "v1", "m");
        jdbc.update("INSERT INTO interview_turns (interview_id, seq, speaker, text) VALUES "
                        + "(?, 0, 'INTERVIEWER', 'Why this role?'), (?, 1, 'CANDIDATE', ?)",
                id, id, "I enjoy working with product teams. ".repeat(sentences));
        sessions.end(id, InterviewStatus.COMPLETED, 60);
        return id;
    }

    private UUID createInterview() throws Exception {
        String body = browser.mutate(post("/api/v1/interviews"), """
                        {"type":"HR","targetRole":"PM","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":10,"personaKey":"alex"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.id"));
    }

    private ResultActions evaluation(UUID id) throws Exception {
        return browser.perform(get(path(id)));
    }

    private ResultActions retry(UUID id) throws Exception {
        return browser.mutate(post(path(id) + "/retry"), null);
    }

    private static String path(UUID id) {
        return "/api/v1/interviews/" + id + "/evaluation";
    }

    private void expireLease(UUID id) {
        jdbc.update("UPDATE evaluations SET lease_expires_at = now() - interval '1 second' WHERE interview_id = ?", id);
    }

    private long requestsRecorded(UUID id) {
        return jdbc.queryForObject("SELECT coalesce(sum(quantity), 0) FROM usage_events "
                + "WHERE interview_id = ? AND unit = 'REQUESTS'", Long.class, id);
    }

    @TestConfiguration
    static class Config {
        @Bean
        @Primary
        SwitchableLlm switchableLlm() {
            return new SwitchableLlm();
        }
    }

    interface Action {
        void run() throws Exception;
    }

    /** The fake evaluator, until a test tells it to fail. */
    static class SwitchableLlm implements EvaluatorLlm {

        private final FakeEvaluatorLlm fake = new FakeEvaluatorLlm();
        private volatile EvaluatorLlmException failure;
        private volatile Action duringCall = () -> { };

        @Override
        public EvaluatorReply evaluate(EvaluatorRequest request) throws EvaluatorLlmException {
            try {
                duringCall.run();
            } catch (Exception e) {
                throw new AssertionError(e);
            }
            if (failure != null) {
                throw failure;
            }
            return fake.evaluate(request);
        }

        @Override
        public String provider() {
            return fake.provider();
        }
    }
}
