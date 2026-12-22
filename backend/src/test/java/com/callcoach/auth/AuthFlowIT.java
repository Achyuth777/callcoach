package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.hamcrest.Matchers.containsString;
import static org.hamcrest.Matchers.not;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.callcoach.common.config.ConsentProperties;
import com.jayway.jsonpath.JsonPath;

import jakarta.servlet.http.Cookie;

/**
 * Drives the real auth flow (session cookie, CSRF, PostgreSQL-backed sessions) the way the browser does.
 * Test users use the {@value #DOMAIN} domain and are removed after each test.
 */
@SpringBootTest
@AutoConfigureMockMvc
class AuthFlowIT {

    private static final String DOMAIN = "@it.callcoach.test";
    private static final String PASSWORD = "correct horse battery";

    @Autowired private MockMvc mvc;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ConsentProperties consent;

    @AfterEach
    void removeTestUsers() {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE email LIKE ?)",
                "%" + DOMAIN);
        jdbc.update("DELETE FROM users WHERE email LIKE ?", "%" + DOMAIN);
    }

    @Test
    void registerLoginMeLogout() throws Exception {
        Browser browser = new Browser();
        String email = uniqueEmail();

        browser.mutate(post("/api/v1/auth/register"), registerJson(email.toUpperCase(), PASSWORD, "Asha"))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.displayName").value("Asha"))
                .andExpect(jsonPath("$.consentRequired").value(true))
                .andExpect(jsonPath("$.passwordHash").doesNotExist());

        String sessionBeforeLogin = browser.sessionId();
        browser.login(email, PASSWORD).andExpect(status().isNoContent());
        assertThat(browser.sessionId()).as("session id is rotated on login").isNotEqualTo(sessionBeforeLogin);

        browser.perform(get("/api/v1/auth/me"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email))
                .andExpect(jsonPath("$.displayName").value("Asha"));

        browser.mutate(post("/api/v1/auth/logout"), null).andExpect(status().isNoContent());
        browser.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
    }

    @Test
    void wrongPasswordAndUnknownEmailGiveTheSameAnswer() throws Exception {
        Browser browser = new Browser();
        String email = uniqueEmail();
        browser.register(email);

        browser.login(email, "wrong password!!")
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid email or password."));
        browser.login(uniqueEmail(), PASSWORD)
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.detail").value("Invalid email or password."));
    }

    @Test
    void mutatingRequestWithoutCsrfTokenIsRejected() throws Exception {
        Browser browser = new Browser();

        browser.perform(post("/api/v1/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(registerJson(uniqueEmail(), PASSWORD, "Asha")))
                .andExpect(status().isForbidden())
                .andExpect(jsonPath("$.status").value(403));
    }

    @Test
    void emailIsUniqueIgnoringCase() throws Exception {
        Browser browser = new Browser();
        String email = uniqueEmail();
        browser.register(email);

        browser.mutate(post("/api/v1/auth/register"), registerJson(email.toUpperCase(), PASSWORD, "Other"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.status").value(400))
                .andExpect(jsonPath("$.title").value("Registration failed"))
                .andExpect(jsonPath("$.detail").value("Could not create an account with those details."))
                .andExpect(content().string(not(containsString("already"))))
                .andExpect(content().string(not(containsString(email.toLowerCase()))));
    }

    @Test
    void invalidRegistrationListsTheFields() throws Exception {
        new Browser().mutate(post("/api/v1/auth/register"), registerJson("not-an-email", "short", ""))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.errors[?(@.field == 'email')]").exists())
                .andExpect(jsonPath("$.errors[?(@.field == 'password')]").exists())
                .andExpect(jsonPath("$.errors[?(@.field == 'displayName')]").exists());
    }

    @Test
    void protectedEndpointWithoutSessionIsUnauthorized() throws Exception {
        new Browser().perform(get("/api/v1/auth/me"))
                .andExpect(status().isUnauthorized())
                .andExpect(jsonPath("$.status").value(401));
    }

    @Test
    void consentMustMatchTheCurrentVersion() throws Exception {
        Browser browser = new Browser();
        String email = uniqueEmail();
        browser.register(email);
        browser.login(email, PASSWORD);

        browser.mutate(post("/api/v1/me/consent"), "{\"consentVersion\":\"outdated\"}")
                .andExpect(status().isBadRequest());
        browser.mutate(post("/api/v1/me/consent"), "{\"consentVersion\":\"" + consent.currentVersion() + "\"}")
                .andExpect(status().isNoContent());

        browser.perform(get("/api/v1/auth/me")).andExpect(jsonPath("$.consentRequired").value(false));
    }

    @Test
    void deletingTheAccountRemovesTheUserAndAllItsSessions() throws Exception {
        String email = uniqueEmail();
        Browser laptop = new Browser();
        laptop.register(email);
        laptop.login(email, PASSWORD);
        Browser phone = new Browser();
        phone.login(email, PASSWORD);

        laptop.mutate(delete("/api/v1/me"), null).andExpect(status().isNoContent());

        laptop.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
        phone.perform(get("/api/v1/auth/me")).andExpect(status().isUnauthorized());
        new Browser().login(email, PASSWORD).andExpect(status().isUnauthorized());
        assertThat(jdbc.queryForObject("SELECT count(*) FROM users WHERE email = ?", Integer.class, email)).isZero();
    }

    @Test
    void repeatedLoginAttemptsFromOneAddressAreRateLimited() throws Exception {
        Browser browser = new Browser();
        String email = uniqueEmail();
        for (int i = 0; i < 10; i++) {
            browser.login(email, PASSWORD).andExpect(status().isUnauthorized());
        }

        browser.login(email, PASSWORD)
                .andExpect(status().isTooManyRequests())
                .andExpect(header().exists("Retry-After"))
                .andExpect(jsonPath("$.status").value(429));
    }

    private static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + DOMAIN;
    }

    private static String registerJson(String email, String password, String displayName) {
        return "{\"email\":\"%s\",\"password\":\"%s\",\"displayName\":\"%s\"}".formatted(email, password, displayName);
    }

    /** Keeps the session cookie and CSRF token between requests, and uses its own client address. */
    private final class Browser {
        private final String address = "10.%d.%d.%d".formatted(rand(), rand(), rand());
        private Cookie session;
        private String csrfToken;
        private String csrfHeader;

        ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
            request.with(r -> { r.setRemoteAddr(address); return r; });
            if (session != null) {
                request.cookie(session);
            }
            return mvc.perform(request).andDo(this::remember);
        }

        /** A state-changing request: sends the CSRF token, fetching one first if needed. */
        ResultActions mutate(MockHttpServletRequestBuilder request, String json) throws Exception {
            if (csrfToken == null) {
                fetchCsrf();
            }
            request.header(csrfHeader, csrfToken);
            if (json != null) {
                request.contentType(MediaType.APPLICATION_JSON).content(json);
            }
            return perform(request);
        }

        void register(String email) throws Exception {
            mutate(post("/api/v1/auth/register"), registerJson(email, PASSWORD, "Test User")).andExpect(status().isCreated());
        }

        ResultActions login(String email, String password) throws Exception {
            ResultActions result = mutate(post("/api/v1/auth/login"),
                    "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
            csrfToken = null; // the token is rotated on login, like the frontend refetches it
            return result;
        }

        String sessionId() {
            return session == null ? null : session.getValue();
        }

        private void fetchCsrf() throws Exception {
            MvcResult result = perform(get("/api/v1/auth/csrf")).andExpect(status().isOk()).andReturn();
            String body = result.getResponse().getContentAsString();
            csrfToken = JsonPath.read(body, "$.token");
            csrfHeader = JsonPath.read(body, "$.headerName");
        }

        private void remember(MvcResult result) {
            Cookie cookie = result.getResponse().getCookie("SESSION");
            if (cookie != null) {
                session = cookie.getMaxAge() == 0 ? null : cookie;
            }
        }

        private static int rand() {
            return ThreadLocalRandom.current().nextInt(1, 255);
        }
    }
}
