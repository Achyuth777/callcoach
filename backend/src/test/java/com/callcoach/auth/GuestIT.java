package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;

import java.util.UUID;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.callcoach.common.config.ConsentProperties;

import jakarta.servlet.http.Cookie;

/** Demo guests against the real database. Each test starts from no guests, each guest from its own address. */
@SpringBootTest(properties = {
        "callcoach.guest.max-per-day=1000",
        "callcoach.email-verification.required=true",
        "callcoach.auth.new-sessions-per-minute=1000" })
@AutoConfigureMockMvc
class GuestIT {

    private static int address;

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;
    @Autowired private GuestSweeper sweeper;

    @BeforeEach
    @AfterEach
    void removeGuests() {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE is_guest)");
        jdbc.update("DELETE FROM users WHERE is_guest");
    }

    @Test
    void aVisitorGetsASessionButStillHasToConsent() throws Exception {
        Cookie session = guest(nextAddress()).andExpect(status().isCreated())
                .andExpect(jsonPath("$.guest").value(true))
                .andExpect(jsonPath("$.consentRequired").value(true))
                .andExpect(jsonPath("$.emailVerificationRequired").value(false))
                .andReturn().getResponse().getCookie("SESSION");
        assertThat(session).isNotNull();

        create(session, 10).andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("Consent required"));

        // Asking again while signed in creates nobody.
        mvc.perform(post("/api/v1/auth/guest").cookie(session).with(csrf())).andExpect(status().isOk())
                .andExpect(jsonPath("$.guest").value(true));
        assertThat(guests()).isEqualTo(1);
    }

    @Test
    void theDemoIsOneTenMinuteInterview() throws Exception {
        Cookie session = consentingGuest();

        create(session, 20).andExpect(status().isForbidden()).andExpect(jsonPath("$.title").value("Not available in demo mode"));
        create(session, 10).andExpect(status().isCreated());
        create(session, 10).andExpect(status().isForbidden());
    }

    @Test
    void anOldGuestCannotSetUpAnInterview() throws Exception {
        Cookie session = consentingGuest();
        jdbc.update("UPDATE users SET created_at = now() - interval '3 hours' WHERE is_guest");

        create(session, 10).andExpect(status().isForbidden());
    }

    @Test
    void aGuestCannotDeleteTheAccountOrResetAPassword() throws Exception {
        Cookie session = consentingGuest();
        mvc.perform(delete("/api/v1/me").cookie(session).with(csrf())).andExpect(status().isForbidden());
        String email = jdbc.queryForObject("SELECT email FROM users WHERE is_guest", String.class);

        mvc.perform(post("/api/v1/auth/password/forgot").with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"email\":\"%s\"}".formatted(email))).andExpect(status().isForbidden());
    }

    @Test
    void oneAddressCanStartOnlyAFewGuestsAnHour() throws Exception {
        String same = nextAddress();
        for (int i = 0; i < 3; i++) {
            guest(same).andExpect(status().isCreated());
        }

        guest(same).andExpect(status().isTooManyRequests()).andExpect(header().exists("Retry-After"));
    }

    @Test
    void guestsOlderThanADayAreDeletedButTheUsageLedgerStays() throws Exception {
        consentingGuest();
        UUID id = jdbc.queryForObject("SELECT id FROM users WHERE is_guest", UUID.class);
        jdbc.update("INSERT INTO usage_events (user_id, provider, unit, quantity) VALUES (?, 'callcoach', 'INTERVIEW_STARTS', 1)", id);
        long events = count("SELECT count(*) FROM usage_events");
        assertThat(sweeper.sweep()).isZero();
        jdbc.update("UPDATE users SET created_at = now() - interval '25 hours' WHERE id = ?", id);

        assertThat(sweeper.sweep()).isEqualTo(1);

        assertThat(guests()).isZero();
        assertThat(count("SELECT count(*) FROM spring_session WHERE principal_name = '" + id + "'")).isZero();
        assertThat(count("SELECT count(*) FROM usage_events")).isEqualTo(events);
    }

    private Cookie consentingGuest() throws Exception {
        Cookie session = guest(nextAddress()).andExpect(status().isCreated()).andReturn().getResponse().getCookie("SESSION");
        mvc.perform(post("/api/v1/me/consent").cookie(session).with(csrf()).contentType(MediaType.APPLICATION_JSON)
                .content("{\"consentVersion\":\"%s\"}".formatted(consent.currentVersion())))
                .andExpect(status().isNoContent());
        return session;
    }

    private static String nextAddress() {
        return "203.0.113." + ++address;
    }

    private ResultActions guest(String from) throws Exception {
        return mvc.perform(post("/api/v1/auth/guest").with(csrf()).with(request -> {
            request.setRemoteAddr(from);
            return request;
        }));
    }

    private ResultActions create(Cookie session, int minutes) throws Exception {
        return mvc.perform(post("/api/v1/interviews").cookie(session).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content("""
                        {"type":"TECHNICAL","targetRole":"Backend Engineer","seniority":"MID","difficulty":"STANDARD",
                         "durationMinutes":%d,"personaKey":"priya"}""".formatted(minutes)));
    }

    private long guests() {
        return count("SELECT count(*) FROM users WHERE is_guest");
    }

    private long count(String sql) {
        return jdbc.queryForObject(sql, Long.class);
    }
}
