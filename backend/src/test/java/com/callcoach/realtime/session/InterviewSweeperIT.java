package com.callcoach.realtime.session;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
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
import com.callcoach.support.TestBrowser;
import com.jayway.jsonpath.JsonPath;

@SpringBootTest
@AutoConfigureMockMvc
class InterviewSweeperIT {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private InterviewSweeper sweeper;

    @AfterEach
    void cleanUp() {
        TestBrowser.removeTestUsers(jdbc);
    }

    @Test
    void abandonsLiveInterviewsWithAStaleHeartbeatOnly() throws Exception {
        TestBrowser browser = new TestBrowser(mvc);
        browser.signUp(consent.currentVersion());
        UUID stale = create(browser);
        UUID fresh = create(browser);
        UUID notStarted = create(browser);
        markLive(stale, "now() - interval '10 minutes'"); // one live interview per user: one at a time

        sweeper.sweep();

        assertThat(statusOf(stale)).isEqualTo("ABANDONED");
        assertThat(jdbc.queryForObject("SELECT ended_at IS NOT NULL FROM interviews WHERE id = ?", Boolean.class,
                stale)).isTrue();
        assertThat(jdbc.queryForList("SELECT interview_id FROM evaluations WHERE interview_id IN (?, ?, ?)", UUID.class,
                stale, fresh, notStarted)).containsExactly(stale);

        markLive(fresh, "now() - interval '30 seconds'");
        sweeper.sweep();
        assertThat(statusOf(fresh)).isEqualTo("IN_PROGRESS");
        assertThat(statusOf(notStarted)).isEqualTo("CREATED");
    }

    private void markLive(UUID id, String heartbeatSql) {
        jdbc.update("UPDATE interviews SET status = 'IN_PROGRESS', started_at = now() - interval '20 minutes', "
                + "prompt_version = 'v1', llm_model = 'm', last_heartbeat_at = " + heartbeatSql + " WHERE id = ?", id);
    }

    private String statusOf(UUID id) {
        return jdbc.queryForObject("SELECT status FROM interviews WHERE id = ?", String.class, id);
    }

    private static UUID create(TestBrowser browser) throws Exception {
        String body = browser.mutate(post("/api/v1/interviews"), """
                        {"type":"HR","targetRole":"PM","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":10,"personaKey":"alex"}""")
                .andExpect(status().isCreated()).andReturn().getResponse().getContentAsString();
        return UUID.fromString(JsonPath.read(body, "$.id"));
    }
}
