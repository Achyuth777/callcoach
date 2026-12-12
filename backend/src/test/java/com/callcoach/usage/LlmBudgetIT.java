package com.callcoach.usage;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

import com.callcoach.common.config.ConsentProperties;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.support.TestBrowser;
import com.jayway.jsonpath.JsonPath;

/** The shared daily quota against the real ledger. Budget: one 10-minute interview (12 requests) and 3 to spare. */
@SpringBootTest(properties = {"callcoach.llm.provider=fake", "callcoach.llm-budget.daily-requests=15"})
@AutoConfigureMockMvc
class LlmBudgetIT {

    private static final String PROVIDER = "FAKE";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private InterviewService interviews;
    @Autowired private UsageLedger ledger;
    @Autowired private LlmBudget budget;

    private TestBrowser browser;
    private String email;

    @BeforeEach
    void signUp() throws Exception {
        jdbc.update("DELETE FROM usage_events");
        browser = new TestBrowser(mvc);
        email = browser.signUp(consent.currentVersion());
    }

    @AfterEach
    void cleanUp() {
        jdbc.update("DELETE FROM usage_events");
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void anInterviewWithoutRoomDoesNotStartAndUsesNoDailySlot() throws Exception {
        UUID id = createInterview();
        ledger.recordLlmCall(userId(), null, PROVIDER, 4, 100, 50);
        browser.perform(get("/api/v1/me/usage")).andExpect(jsonPath("$.llmQuotaAvailable").value(false));

        assertThatThrownBy(() -> interviews.start(userId(), id, "v1", "fake"))
                .isInstanceOf(LlmBudgetExhaustedException.class);
        browser.perform(get("/api/v1/interviews/" + id)).andExpect(jsonPath("$.status").value("CREATED"));
        browser.perform(get("/api/v1/me/usage")).andExpect(jsonPath("$.interviewsToday").value(0));

        jdbc.update("DELETE FROM usage_events");
        browser.perform(get("/api/v1/me/usage")).andExpect(jsonPath("$.llmQuotaAvailable").value(true));
        interviews.start(userId(), id, "v1", "fake");
        assertThat(budget.hasRoomFor(10)).as("the running interview keeps its share").isFalse();
    }

    @Test
    void yesterdaysRequestsDoNotCount() {
        ledger.recordLlmCall(userId(), null, PROVIDER, 15, 0, 0);
        assertThat(budget.hasRoomFor(10)).isFalse();
        jdbc.update("UPDATE usage_events SET created_at = created_at - interval '1 day'");
        assertThat(budget.hasRoomFor(10)).isTrue();
    }

    @Test
    void onlyAdminsSeeTheTotals() throws Exception {
        ledger.recordLlmCall(userId(), null, PROVIDER, 4, 100, 50);
        new TestBrowser(mvc).perform(get("/api/v1/admin/usage")).andExpect(status().isUnauthorized());
        browser.perform(get("/api/v1/admin/usage")).andExpect(status().isForbidden());
        browser.perform(get("/api/v1/auth/me")).andExpect(jsonPath("$.admin").value(false));

        jdbc.update("UPDATE users SET role = 'ADMIN' WHERE email = ?", email);
        TestBrowser admin = new TestBrowser(mvc);
        admin.login(email, TestBrowser.PASSWORD).andExpect(status().isNoContent());
        admin.perform(get("/api/v1/auth/me")).andExpect(jsonPath("$.admin").value(true));
        admin.perform(get("/api/v1/admin/usage")).andExpect(status().isOk())
                .andExpect(jsonPath("$.requestsToday").value(4))
                .andExpect(jsonPath("$.dailyRequestBudget").value(15))
                .andExpect(jsonPath("$.quotaUsedUp").value(false))
                .andExpect(jsonPath("$.days[0].day").value(budget.status().day().date().toString()))
                .andExpect(jsonPath("$.days[0].requests").value(4))
                .andExpect(jsonPath("$.days[0].inputTokens").value(100))
                .andExpect(jsonPath("$.days[0].outputTokens").value(50));
    }

    private UUID createInterview() throws Exception {
        String body = browser.mutate(post("/api/v1/interviews"), """
                        {"type":"HR","targetRole":"Backend Engineer","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":10,"personaKey":"alex"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.id"));
    }

    private UUID userId() {
        return jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email);
    }
}
