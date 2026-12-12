package com.callcoach.progress;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.hasSize;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.math.BigDecimal;
import java.util.List;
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
import com.callcoach.support.TestBrowser;

/** Trends, focus areas and history scores from stored reports. */
@SpringBootTest(properties = "callcoach.llm.provider=fake")
@AutoConfigureMockMvc
class ProgressIT {

    private static final List<String> HR = List.of("motivation_fit", "clarity_conciseness", "professionalism",
            "self_awareness", "candidate_questions");

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;

    private TestBrowser browser;
    private UUID userId;

    @BeforeEach
    void signUp() throws Exception {
        browser = new TestBrowser(mvc);
        userId = userId(browser.signUp(consent.currentVersion()));
    }

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void showsTheScoresOfOneTypeOldestFirstAndTheFocusAreas() throws Exception {
        UUID newer = scored(userId, "HR", 1, "3.2", 4, 3, 5, 2, 2);
        UUID older = scored(userId, "HR", 9, "2.2", 2, 3, 3, 1, 2);
        scored(userId, "TECHNICAL", 5, "4.0");

        browser.perform(get("/api/v1/progress?type=HR")).andExpect(status().isOk())
                .andExpect(jsonPath("$.type").value("HR"))
                .andExpect(jsonPath("$.criteria[*].key").value(contains(HR.toArray())))
                .andExpect(jsonPath("$.interviews[*].interviewId").value(contains(older.toString(), newer.toString())))
                .andExpect(jsonPath("$.interviews[1].overallScore").value(3.2))
                .andExpect(jsonPath("$.interviews[1].seniority").value("MID"))
                .andExpect(jsonPath("$.interviews[1].scores.motivation_fit").value(4))
                .andExpect(jsonPath("$.focusAreas[*].criterion.key")
                        .value(contains("self_awareness", "candidate_questions", "motivation_fit")))
                .andExpect(jsonPath("$.focusAreas[0].averageScore").value(1.5))
                .andExpect(jsonPath("$.focusAreas[0].interviews").value(2));
    }

    @Test
    void withoutATypeItShowsTheLatestScoredOne() throws Exception {
        browser.perform(get("/api/v1/progress")).andExpect(status().isOk())
                .andExpect(jsonPath("$.interviews").value(hasSize(0)))
                .andExpect(jsonPath("$.focusAreas").value(hasSize(0)));

        scored(userId, "HR", 5, "3.0", 3, 3, 3, 3, 3);
        scored(userId, "BEHAVIOURAL", 1, "3.0");
        browser.perform(get("/api/v1/progress")).andExpect(jsonPath("$.type").value("BEHAVIOURAL"));
        browser.perform(get("/api/v1/progress?type=NOPE")).andExpect(status().isBadRequest());
    }

    @Test
    void theHistoryShowsScoresOnlyForFinishedReports() throws Exception {
        scored(userId, "HR", 5, "3.4");
        UUID pending = scored(userId, "HR", 1, "2.0");
        jdbc.update("UPDATE evaluations SET status = 'PENDING' WHERE interview_id = ?", pending);

        browser.perform(get("/api/v1/interviews")).andExpect(status().isOk())
                .andExpect(jsonPath("$.items[0].overallScore").isEmpty())
                .andExpect(jsonPath("$.items[1].overallScore").value(3.4));
    }

    @Test
    void progressIsPrivate() throws Exception {
        TestBrowser stranger = new TestBrowser(mvc);
        scored(userId(stranger.signUp(consent.currentVersion())), "HR", 1, "5.0", 5, 5, 5, 5, 5);

        browser.perform(get("/api/v1/progress?type=HR")).andExpect(jsonPath("$.interviews").value(hasSize(0)));
        new TestBrowser(mvc).perform(get("/api/v1/progress")).andExpect(status().isUnauthorized());
    }

    private UUID userId(String email) {
        return jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email);
    }

    /** @param scores in the order of {@link #HR} */
    private UUID scored(UUID owner, String type, int daysAgo, String overall, int... scores) {
        UUID interview = jdbc.queryForObject("""
                INSERT INTO interviews (user_id, type, target_role, seniority, difficulty, persona_key,
                        planned_duration_seconds, status, prompt_version, llm_model, created_at, started_at, ended_at)
                VALUES (?, ?, 'PM', 'MID', 'STANDARD', 'alex', 600, 'COMPLETED', 'v1', 'm', now() - make_interval(days => ?),
                        now() - make_interval(days => ?), now() - make_interval(days => ?)) RETURNING id""",
                UUID.class, owner, type, daysAgo, daysAgo, daysAgo);
        UUID evaluation = jdbc.queryForObject("""
                INSERT INTO evaluations (interview_id, user_id, interview_type, status, rubric_version, prompt_version,
                        llm_model, overall_score, summary, strengths, improvements, questions, completed_at)
                VALUES (?, ?, ?, 'COMPLETED', 'v1', 'v1', 'm', ?, 's', '[]', '[]', '[]', now()) RETURNING id""",
                UUID.class, interview, owner, type, new BigDecimal(overall));
        for (int i = 0; i < scores.length; i++) {
            jdbc.update("INSERT INTO evaluation_criteria (evaluation_id, criterion_key, score, evidence, feedback) "
                    + "VALUES (?, ?, ?, '[]', 'f')", evaluation, HR.get(i), scores[i]);
        }
        return interview;
    }
}
