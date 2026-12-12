package com.callcoach.support;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.util.UUID;
import java.util.concurrent.ThreadLocalRandom;

import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.ResultActions;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import com.jayway.jsonpath.JsonPath;

import jakarta.servlet.http.Cookie;

/**
 * Acts like one browser against MockMvc: keeps the session cookie and CSRF token between requests and uses its
 * own client address (so rate limits do not leak between tests). Test users use the {@value #DOMAIN} domain.
 */
public final class TestBrowser {

    public static final String DOMAIN = "@it.callcoach.test";
    public static final String PASSWORD = "correct horse battery";

    private final MockMvc mvc;
    private final String address = "10.%d.%d.%d".formatted(rand(), rand(), rand());
    private Cookie session;
    private String csrfToken;
    private String csrfHeader;

    public TestBrowser(MockMvc mvc) {
        this.mvc = mvc;
    }

    public static String uniqueEmail() {
        return "user-" + UUID.randomUUID() + DOMAIN;
    }

    public static String registerJson(String email, String password, String displayName) {
        return "{\"email\":\"%s\",\"password\":\"%s\",\"displayName\":\"%s\"}".formatted(email, password, displayName);
    }

    /** Deletes every test user, their sessions, and (by cascade) their data. Call from {@code @AfterEach}. */
    public static void removeTestUsers(JdbcTemplate jdbc) {
        jdbc.update("DELETE FROM spring_session WHERE principal_name IN (SELECT id::text FROM users WHERE email LIKE ?)",
                "%" + DOMAIN);
        jdbc.update("DELETE FROM users WHERE email LIKE ?", "%" + DOMAIN);
    }

    public ResultActions perform(MockHttpServletRequestBuilder request) throws Exception {
        request.with(r -> {
            r.setRemoteAddr(address);
            return r;
        });
        if (session != null) {
            request.cookie(session);
        }
        return mvc.perform(request).andDo(this::remember);
    }

    /** A state-changing request: sends the CSRF token, fetching one first if needed. {@code json} may be null. */
    public ResultActions mutate(MockHttpServletRequestBuilder request, String json) throws Exception {
        if (csrfToken == null) {
            fetchCsrf();
        }
        request.header(csrfHeader, csrfToken);
        if (json != null) {
            request.contentType(MediaType.APPLICATION_JSON).content(json);
        }
        return perform(request);
    }

    public void register(String email) throws Exception {
        mutate(post("/api/v1/auth/register"), registerJson(email, PASSWORD, "Test User")).andExpect(status().isCreated());
    }

    public ResultActions login(String email, String password) throws Exception {
        ResultActions result = mutate(post("/api/v1/auth/login"),
                "{\"email\":\"%s\",\"password\":\"%s\"}".formatted(email, password));
        csrfToken = null; // the token is rotated on login, like the frontend refetches it
        return result;
    }

    /** Registers a new user, signs in, and (optionally) accepts the given consent version. Returns the email. */
    public String signUp(String consentVersion) throws Exception {
        String email = uniqueEmail();
        register(email);
        login(email, PASSWORD).andExpect(status().isNoContent());
        if (consentVersion != null) {
            mutate(post("/api/v1/me/consent"), "{\"consentVersion\":\"" + consentVersion + "\"}")
                    .andExpect(status().isNoContent());
        }
        return email;
    }

    public String sessionId() {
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
