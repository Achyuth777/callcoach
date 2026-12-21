package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.csrf;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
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
import com.callcoach.interview.domain.EmailNotVerifiedException;
import com.callcoach.interview.domain.InterviewService;

import jakarta.servlet.http.Cookie;

/** Email verification against the real database; emails are caught instead of sent. */
@SpringBootTest(properties = {
        "callcoach.email-verification.required=true",
        "callcoach.links.app-url=https://app.example.test",
        "callcoach.auth.registrations-per-hour=1000",
        "callcoach.auth.new-sessions-per-minute=1000",
        "callcoach.auth.login-attempts-per-minute=1000" })
@AutoConfigureMockMvc
@Import(EmailVerificationIT.CaughtEmail.class)
class EmailVerificationIT {

    private static final String DOMAIN = "@verify.it.callcoach.test";
    private static final String PASSWORD = "correct horse battery";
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
    @Autowired private InterviewService interviews;

    private String email;
    private Cookie session;

    @BeforeEach
    void register() throws Exception {
        OUTBOX.clear();
        email = UUID.randomUUID() + DOMAIN;
        send("auth/register", "{\"email\":\"%s\",\"password\":\"%s\",\"displayName\":\"Asha\"}".formatted(email, PASSWORD))
                .andExpect(status().isCreated()).andExpect(jsonPath("$.emailVerificationRequired").value(true));
        session = send("auth/login", "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, PASSWORD))
                .andExpect(status().isNoContent()).andReturn().getResponse().getCookie("SESSION");
        assertThat(session).isNotNull();
    }

    @AfterEach
    void removeTestUsers() {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE email LIKE ?)",
                "%" + DOMAIN);
        jdbc.update("DELETE FROM users WHERE email LIKE ?", "%" + DOMAIN);
    }

    @Test
    void theEmailedLinkConfirmsTheAddressOnce() throws Exception {
        UUID userId = jdbc.queryForObject("SELECT id FROM users WHERE email = ?", UUID.class, email);
        assertThat(catchStart(userId)).isInstanceOf(EmailNotVerifiedException.class);

        String token = sentToken();
        verify(token).andExpect(status().isNoContent());

        me().andExpect(jsonPath("$.emailVerificationRequired").value(false));
        assertThat(catchStart(userId)).isNotInstanceOf(EmailNotVerifiedException.class);
        verify(token).andExpect(status().isBadRequest()).andExpect(jsonPath("$.title").value("Link not valid"));
    }

    @Test
    void aNewLinkCanBeAskedForButOnlyAFewTimesAnHour() throws Exception {
        String first = sentToken();
        resend().andExpect(status().isAccepted());
        String second = sentToken();
        verify(first).andExpect(status().isBadRequest());
        resend().andExpect(status().isAccepted());
        sentToken();
        resend().andExpect(status().isTooManyRequests());

        verify(second).andExpect(status().isBadRequest()); // replaced by the third
        me().andExpect(jsonPath("$.emailVerificationRequired").value(true));
    }

    private Throwable catchStart(UUID userId) {
        try {
            interviews.start(userId, UUID.randomUUID(), "test", "test");
            return null;
        } catch (RuntimeException e) {
            return e;
        }
    }

    private String sentToken() throws InterruptedException {
        List<String> sent = OUTBOX.poll(5, TimeUnit.SECONDS);
        assertThat(sent).isNotNull();
        assertThat(sent.get(0)).isEqualTo(email);
        Matcher link = Pattern.compile("https://app\\.example\\.test/verify-email#token=([\\w-]+)").matcher(sent.get(1));
        assertThat(link.find()).isTrue();
        return link.group(1);
    }

    private ResultActions me() throws Exception {
        return mvc.perform(get("/api/v1/auth/me").cookie(session)).andExpect(status().isOk());
    }

    private ResultActions resend() throws Exception {
        return mvc.perform(post("/api/v1/me/verification-email").cookie(session).with(csrf()));
    }

    private ResultActions verify(String token) throws Exception {
        return send("auth/email/verify", "{\"token\":\"%s\"}".formatted(token));
    }

    private ResultActions send(String path, String json) throws Exception {
        return mvc.perform(post("/api/v1/" + path).with(csrf()).contentType(MediaType.APPLICATION_JSON).content(json));
    }
}
