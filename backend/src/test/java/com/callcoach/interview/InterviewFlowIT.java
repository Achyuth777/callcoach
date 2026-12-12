package com.callcoach.interview;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.containsInAnyOrder;
import static org.hamcrest.Matchers.greaterThanOrEqualTo;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import com.callcoach.common.config.ConsentProperties;
import com.callcoach.interview.domain.AnotherInterviewLiveException;
import com.callcoach.interview.domain.InterviewNotFoundException;
import com.callcoach.interview.domain.InterviewNotStartableException;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.interview.domain.InterviewStatus;
import com.callcoach.support.TestBrowser;
import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
class InterviewFlowIT {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private InterviewService interviews;

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void optionsListTheChoicesAndAtLeastTwoPersonas() throws Exception {
        TestBrowser browser = signedInWithConsent();

        browser.perform(get("/api/v1/interview-options"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.types[*].value").value(containsInAnyOrder("TECHNICAL", "HR", "BEHAVIOURAL", "SYSTEM_DESIGN")))
                .andExpect(jsonPath("$.durationsMinutes").value(contains(10, 20, 30, 45)))
                .andExpect(jsonPath("$.personas.length()").value(greaterThanOrEqualTo(2)))
                .andExpect(jsonPath("$.personas[0].key").isNotEmpty());
    }

    @Test
    void interviewEndpointsRequireSignIn() throws Exception {
        new TestBrowser(mvc).perform(get("/api/v1/interviews")).andExpect(status().isUnauthorized());
    }

    @Test
    void creatingRequiresConsent() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(null);

        browser.mutate(post("/api/v1/interviews"), createJson("TECHNICAL", 20))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.title").value("Consent required"));
    }

    @Test
    void createListViewDelete() throws Exception {
        TestBrowser browser = signedInWithConsent();

        String body = browser.mutate(post("/api/v1/interviews"), createJson("BEHAVIOURAL", 30))
                .andExpect(status().isCreated())
                .andExpect(header().exists("Location"))
                .andExpect(jsonPath("$.type").value("BEHAVIOURAL"))
                .andExpect(jsonPath("$.targetRole").value("Backend Engineer"))
                .andExpect(jsonPath("$.seniority").value("MID"))
                .andExpect(jsonPath("$.difficulty").value("STANDARD"))
                .andExpect(jsonPath("$.durationMinutes").value(30))
                .andExpect(jsonPath("$.persona.key").value("alex"))
                .andExpect(jsonPath("$.persona.name").isNotEmpty())
                .andExpect(jsonPath("$.status").value("CREATED"))
                .andExpect(jsonPath("$.createdAt").isNotEmpty())
                .andReturn().getResponse().getContentAsString();
        String id = JsonPath.read(body, "$.id");

        browser.perform(get("/api/v1/interviews"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.items", hasSize(1)))
                .andExpect(jsonPath("$.items[0].id").value(id))
                .andExpect(jsonPath("$.items[0].durationMinutes").value(30))
                .andExpect(jsonPath("$.totalItems").value(1));
        browser.perform(get("/api/v1/interviews/" + id)).andExpect(status().isOk()).andExpect(jsonPath("$.id").value(id));

        browser.mutate(delete("/api/v1/interviews/" + id), null).andExpect(status().isNoContent());
        browser.perform(get("/api/v1/interviews/" + id)).andExpect(status().isNotFound());
    }

    @Test
    void anotherUsersInterviewIsNotFound() throws Exception {
        TestBrowser owner = signedInWithConsent();
        String id = createInterview(owner, "HR", 10);
        TestBrowser stranger = signedInWithConsent();

        stranger.perform(get("/api/v1/interviews/" + id)).andExpect(status().isNotFound());
        stranger.perform(get("/api/v1/interviews/" + id + "/transcript")).andExpect(status().isNotFound());
        stranger.mutate(delete("/api/v1/interviews/" + id), null).andExpect(status().isNotFound());
        stranger.perform(get("/api/v1/interviews")).andExpect(jsonPath("$.items", hasSize(0)));
        owner.perform(get("/api/v1/interviews/" + id)).andExpect(status().isOk());
    }

    @Test
    void unknownIdIsNotFound() throws Exception {
        signedInWithConsent().perform(get("/api/v1/interviews/" + UUID.randomUUID())).andExpect(status().isNotFound());
    }

    @Test
    void invalidRequestsListTheFields() throws Exception {
        TestBrowser browser = signedInWithConsent();

        browser.mutate(post("/api/v1/interviews"),
                        "{\"type\":\"TECHNICAL\",\"targetRole\":\" \",\"seniority\":\"MID\",\"difficulty\":\"STANDARD\","
                                + "\"durationMinutes\":15,\"personaKey\":\"alex\"}")
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[?(@.field == 'targetRole')]").exists())
                .andExpect(jsonPath("$.errors[?(@.field == 'durationMinutes')]").exists());

        browser.mutate(post("/api/v1/interviews"), createJson("TECHNICAL", 20).replace("\"alex\"", "\"nobody\""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[?(@.field == 'personaKey')]").exists());

        browser.mutate(post("/api/v1/interviews"), createJson("ASTROLOGY", 20)).andExpect(status().isBadRequest());
    }

    @Test
    void startingCountsAgainstTheDailyLimitAndUsageShowsIt() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        jdbc.update("UPDATE users SET daily_interview_limit = 1 WHERE email = ?", email);
        UUID userId = userId(email);

        String first = createInterview(browser, "TECHNICAL", 10);
        createInterview(browser, "TECHNICAL", 10); // creating alone costs nothing
        interviews.start(userId, UUID.fromString(first), "v1", "test-model");

        browser.mutate(post("/api/v1/interviews"), createJson("TECHNICAL", 10))
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.title").value("Daily interview limit reached"));
        browser.perform(get("/api/v1/me/usage"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.interviewsToday").value(1))
                .andExpect(jsonPath("$.dailyInterviewLimit").value(1))
                .andExpect(jsonPath("$.day").isNotEmpty());
    }

    @Test
    void deletingAStartedInterviewDoesNotGiveTheSlotBack() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        jdbc.update("UPDATE users SET daily_interview_limit = 1 WHERE email = ?", email);
        UUID id = UUID.fromString(createInterview(browser, "HR", 10));
        interviews.start(userId(email), id, "v1", "test-model");
        interviews.end(id, InterviewStatus.COMPLETED);

        browser.mutate(delete("/api/v1/interviews/" + id), null).andExpect(status().isNoContent());

        browser.mutate(post("/api/v1/interviews"), createJson("HR", 10)).andExpect(status().isTooManyRequests());
    }

    @Test
    void onlyOneInterviewCanBeLiveAndOnlyOnce() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        UUID userId = userId(email);
        UUID first = UUID.fromString(createInterview(browser, "HR", 10));
        UUID second = UUID.fromString(createInterview(browser, "HR", 10));
        interviews.start(userId, first, "v1", "test-model");

        assertThatThrownBy(() -> interviews.start(userId, second, "v1", "test-model"))
                .isInstanceOf(AnotherInterviewLiveException.class);
        assertThatThrownBy(() -> interviews.start(userId, first, "v1", "test-model"))
                .isInstanceOf(InterviewNotStartableException.class);
        browser.perform(get("/api/v1/interviews/" + first))
                .andExpect(jsonPath("$.status").value("IN_PROGRESS"))
                .andExpect(jsonPath("$.startedAt").isNotEmpty());
    }

    @Test
    void anotherUserCannotStartMyInterview() throws Exception {
        TestBrowser owner = signedInWithConsent();
        UUID id = UUID.fromString(createInterview(owner, "HR", 10));
        TestBrowser stranger = new TestBrowser(mvc);
        String strangerEmail = stranger.signUp(consent.currentVersion());

        assertThatThrownBy(() -> interviews.start(userId(strangerEmail), id, "v1", "test-model"))
                .isInstanceOf(InterviewNotFoundException.class);
    }

    @Test
    void historyIsNewestFirstFilterableAndPaged() throws Exception {
        TestBrowser browser = signedInWithConsent();
        String first = createInterview(browser, "TECHNICAL", 10);
        String second = createInterview(browser, "HR", 10);
        String third = createInterview(browser, "TECHNICAL", 20);

        browser.perform(get("/api/v1/interviews"))
                .andExpect(jsonPath("$.items[*].id").value(contains(third, second, first)));
        browser.perform(get("/api/v1/interviews").param("type", "TECHNICAL"))
                .andExpect(jsonPath("$.items[*].id").value(contains(third, first)));
        browser.perform(get("/api/v1/interviews").param("size", "2").param("page", "1"))
                .andExpect(jsonPath("$.items[*].id").value(contains(first)))
                .andExpect(jsonPath("$.totalPages").value(2));
    }

    @Test
    void transcriptReturnsTurnsInOrder() throws Exception {
        TestBrowser browser = signedInWithConsent();
        String id = createInterview(browser, "TECHNICAL", 10);
        // Turns are written by the live session (Phase 4); insert them directly here.
        jdbc.update("INSERT INTO interview_turns (interview_id, seq, speaker, text, started_offset_ms) VALUES "
                        + "(?::uuid, 1, 'CANDIDATE', 'I would use a queue.', 9000), "
                        + "(?::uuid, 0, 'INTERVIEWER', 'How would you scale this?', 0)", id, id);

        browser.perform(get("/api/v1/interviews/" + id + "/transcript"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].seq").value(0))
                .andExpect(jsonPath("$[0].speaker").value("INTERVIEWER"))
                .andExpect(jsonPath("$[1].text").value("I would use a queue."))
                .andExpect(jsonPath("$[1].startedOffsetMs").value(9000));
    }

    @Test
    void anInterviewInProgressCannotBeDeleted() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        String email = browser.signUp(consent.currentVersion());
        String id = createInterview(browser, "TECHNICAL", 10);
        interviews.start(userId(email), UUID.fromString(id), "v1", "test-model");

        browser.mutate(delete("/api/v1/interviews/" + id), null)
                .andExpect(status().isConflict())
                .andExpect(jsonPath("$.status").value(409));
    }

    private UUID userId(String email) {
        return jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email);
    }

    private TestBrowser signedInWithConsent() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        return browser;
    }

    private static String createJson(String type, int minutes) {
        return ("{\"type\":\"%s\",\"targetRole\":\"Backend Engineer\",\"seniority\":\"MID\",\"difficulty\":\"STANDARD\","
                + "\"durationMinutes\":%d,\"personaKey\":\"alex\"}").formatted(type, minutes);
    }

    private static String createInterview(TestBrowser browser, String type, int minutes) throws Exception {
        String body = browser.mutate(post("/api/v1/interviews"), createJson(type, minutes))
                .andExpect(status().isCreated())
                .andReturn().getResponse().getContentAsString();
        return JsonPath.read(body, "$.id");
    }
}
