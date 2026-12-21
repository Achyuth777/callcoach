package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.List;
import java.util.UUID;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import com.callcoach.email.EmailSender;

/** Forgot password against the real database; emails are caught instead of sent. */
@SpringBootTest(properties = {
        "callcoach.links.app-url=https://app.example.test/",
        "callcoach.auth.reset-requests-per-hour=1000",
        "callcoach.auth.registrations-per-hour=1000",
        "callcoach.auth.new-sessions-per-minute=1000",
        "callcoach.auth.login-attempts-per-minute=1000" })
@AutoConfigureMockMvc
@Import(PasswordResetIT.CaughtEmail.class)
class PasswordResetIT {

    private static final String DOMAIN = "@reset.it.callcoach.test";
    private static final String OLD = "correct horse battery";
    private static final String NEW = "a brand new passphrase";
    private static final BlockingQueue<List<String>> OUTBOX = new LinkedBlockingQueue<>();

    @TestConfiguration
    static class CaughtEmail {
        @Bean
        @Primary
        EmailSender caughtEmail() {
            return (to, subject, text) -> OUTBOX.add(List.of(to, text));
        }
    }

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;

    private String email;

    @BeforeEach
    void register() throws Exception {
        OUTBOX.clear();
        email = UUID.randomUUID() + DOMAIN;
        send("register", "{\"email\":\"%s\",\"password\":\"%s\",\"displayName\":\"Asha\"}".formatted(email, OLD))
                .andExpect(status().isCreated());
        assertThat(OUTBOX.poll(5, TimeUnit.SECONDS)).as("the verification email").isNotNull();
    }

    @AfterEach
    void removeTestUsers() {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE email LIKE ?)",
                "%" + DOMAIN);
        jdbc.update("DELETE FROM users WHERE email LIKE ?", "%" + DOMAIN);
    }

    @Test
    void theLinkSetsANewPasswordOnceAndSignsOutEverywhere() throws Exception {
        login(OLD).andExpect(status().isNoContent());
        assertThat(sessions()).isPositive();

        String token = askForLink();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM password_reset_tokens WHERE token_hash = ?",
                Integer.class, token)).as("the token itself is not stored").isZero();

        reset(token, NEW).andExpect(status().isNoContent());

        assertThat(sessions()).isZero();
        login(OLD).andExpect(status().isUnauthorized());
        login(NEW).andExpect(status().isNoContent());
        reset(token, "yet another passphrase").andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.title").value("Link not valid"));
    }

    @Test
    void anUnknownAddressGetsTheSameAnswerAndNoEmail() throws Exception {
        send("password/forgot", "{\"email\":\"nobody%s\"}".formatted(DOMAIN)).andExpect(status().isAccepted());

        assertThat(OUTBOX.poll(500, TimeUnit.MILLISECONDS)).isNull();
    }

    @Test
    void aNewLinkReplacesTheOldOneAndAnExpiredOneFails() throws Exception {
        String first = askForLink();
        String second = askForLink();
        reset(first, NEW).andExpect(status().isBadRequest());

        jdbc.update("UPDATE password_reset_tokens SET expires_at = now() - interval '1 second' "
                + "WHERE user_id = (SELECT id FROM users WHERE email = ?)", email);
        reset(second, NEW).andExpect(status().isBadRequest());
        login(OLD).andExpect(status().isNoContent());
    }

    @Test
    void aWeakPasswordDoesNotUseUpTheLink() throws Exception {
        String token = askForLink();

        reset(token, "short").andExpect(status().isBadRequest()).andExpect(jsonPath("$.errors[0].field").value("password"));
        reset(token, NEW).andExpect(status().isNoContent());
    }

    @Test
    void oneAccountGetsOnlyAFewEmailsAnHour() throws Exception {
        for (int i = 0; i < 3; i++) {
            askForLink();
        }
        send("password/forgot", "{\"email\":\"%s\"}".formatted(email)).andExpect(status().isAccepted());

        assertThat(OUTBOX.poll(500, TimeUnit.MILLISECONDS)).isNull();
    }

    private String askForLink() throws Exception {
        send("password/forgot", "{\"email\":\"%s\"}".formatted(email.toUpperCase())).andExpect(status().isAccepted());
        List<String> sent = OUTBOX.poll(5, TimeUnit.SECONDS);
        assertThat(sent).isNotNull();
        assertThat(sent.get(0)).isEqualTo(email);
        Matcher link = Pattern.compile("https://app\\.example\\.test/reset-password#token=([\\w-]+)").matcher(sent.get(1));
        assertThat(link.find()).isTrue();
        return link.group(1);
    }

    private int sessions() {
        return jdbc.queryForObject("SELECT count(*) FROM spring_session WHERE principal_name = "
                + "(SELECT id::text FROM users WHERE email = ?)", Integer.class, email);
    }

    private ResultActions login(String password) throws Exception {
        return send("login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
    }

    private ResultActions reset(String token, String password) throws Exception {
        return send("password/reset", "{\"token\":\"%s\",\"password\":\"%s\"}".formatted(token, password));
    }

    private ResultActions send(String path, String json) throws Exception {
        return mvc.perform(post("/api/v1/auth/" + path).with(csrf())
                .contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
