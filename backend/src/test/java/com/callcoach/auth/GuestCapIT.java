package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;

/** The daily cap on guests for everyone together. */
@SpringBootTest(properties = { "callcoach.guest.max-per-day=2", "callcoach.auth.new-sessions-per-minute=1000" })
@AutoConfigureMockMvc
class GuestCapIT {

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;

    @BeforeEach
    @AfterEach
    void removeGuests() {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE is_guest)");
        jdbc.update("DELETE FROM users WHERE is_guest");
    }

    @Test
    void theDailyCapAppliesAcrossAddresses() throws Exception {
        for (int i = 1; i <= 3; i++) {
            String from = "198.51.100." + i;
            var answer = mvc.perform(post("/api/v1/auth/guest").with(csrf()).with(request -> {
                request.setRemoteAddr(from);
                return request;
            }));
            if (i <= 2) {
                answer.andExpect(status().isCreated());
            } else {
                answer.andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
            }
        }
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE is_guest", Long.class)).isEqualTo(2);
    }
}
