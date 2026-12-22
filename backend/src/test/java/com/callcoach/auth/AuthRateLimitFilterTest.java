package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.filter.ForwardedHeaderFilter;
import org.springframework.web.servlet.ModelAndView;

import jakarta.servlet.http.HttpSession;

class AuthRateLimitFilterTest {

    private static final int LOGINS = 3;
    private static final int REGISTRATIONS = 2;
    private static final int SESSIONS = 5;
    private static final int RESETS = 4;
    private static final int GUESTS = 1;

    private final AuthRateLimitFilter filter = new AuthRateLimitFilter(
            new AuthProperties(LOGINS, REGISTRATIONS, SESSIONS, RESETS, GUESTS), (request, response, handler, error) -> {
                response.setStatus(429);
                return new ModelAndView();
            });

    @Test
    void loginWithoutASessionUsesTheLoginLimit() throws Exception {
        assertThat(allowed("POST", AuthRateLimitFilter.LOGIN_PATH, false)).isEqualTo(LOGINS);
    }

    @Test
    void registrationWithoutASessionUsesTheRegistrationLimit() throws Exception {
        assertThat(allowed("POST", AuthRateLimitFilter.REGISTER_PATH, false)).isEqualTo(REGISTRATIONS);
    }

    @Test
    void askingForResetLinksHasItsOwnLimit() throws Exception {
        assertThat(allowed("POST", AuthRateLimitFilter.FORGOT_PATH, false)).isEqualTo(RESETS);
    }

    @Test
    void startingAsAGuestHasItsOwnLimit() throws Exception {
        assertThat(allowed("POST", AuthRateLimitFilter.GUEST_PATH, false)).isEqualTo(GUESTS);
    }

    @Test
    void leavingTheCookieOutDoesNotGiveFreshAttempts() throws Exception {
        assertThat(allowed("POST", AuthRateLimitFilter.LOGIN_PATH, true)).isEqualTo(LOGINS);
        assertThat(allowed("POST", AuthRateLimitFilter.LOGIN_PATH, false)).isZero();
    }

    @Test
    void otherAnonymousRequestsThatCreateASessionUseTheSessionLimit() throws Exception {
        assertThat(allowed("GET", AuthRateLimitFilter.CSRF_PATH, false)).isEqualTo(SESSIONS);
        assertThat(allowed("POST", "/api/v1/interviews", false)).isZero();
    }

    @Test
    void readsAndSignedInRequestsAreNotLimitedHere() throws Exception {
        assertThat(allowed("GET", "/api/v1/auth/me", false)).isEqualTo(20);
        assertThat(allowed("POST", "/api/v1/interviews", true)).isEqualTo(20);
    }

    @Test
    void madeUpAddressesDoNotGiveEndlessAttempts() throws Exception {
        assertThat(madeUpAddressesAllowed("203.0.113.9")).isEqualTo(LOGINS * AuthRateLimitFilter.PER_PROXY_FACTOR);
        assertThat(forwardedLogin("192.0.2.1", "203.0.113.10")).isTrue(); // others are not locked out
    }

    @Test
    void madeUpAddressesAreLimitedWithoutCloudflareToo() throws Exception {
        assertThat(madeUpAddressesAllowed(null)).isEqualTo(LOGINS * AuthRateLimitFilter.PER_PROXY_FACTOR);
    }

    @Test
    void visitorsBehindTheSameProxyHaveTheirOwnLimit() throws Exception {
        for (int i = 0; i < LOGINS; i++) {
            assertThat(forwardedLogin("192.0.2.1", "203.0.113.9")).isTrue();
        }
        assertThat(forwardedLogin("192.0.2.1", "203.0.113.9")).isFalse();
        assertThat(forwardedLogin("192.0.2.2", "203.0.113.9")).isTrue();
    }

    /** How many of 100 logins get through, each with another made-up address. */
    private int madeUpAddressesAllowed(String connectingAddress) throws Exception {
        int allowed = 0;
        for (int i = 0; i < 100; i++) {
            allowed += forwardedLogin("198.51.100." + i, connectingAddress) ? 1 : 0;
        }
        return allowed;
    }

    /** A login as it arrives on Render: Spring reads the forwarded headers first, and the last hop changes. */
    private boolean forwardedLogin(String claimedAddress, String connectingAddress) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", AuthRateLimitFilter.LOGIN_PATH);
        request.setRemoteAddr("10.0.0.1");
        request.addHeader("X-Forwarded-For", claimedAddress + ", 172.68.0." + claimedAddress.hashCode() % 200);
        if (connectingAddress != null) {
            request.addHeader("CF-Connecting-IP", connectingAddress);
        }
        MockHttpServletResponse response = new MockHttpServletResponse();
        new ForwardedHeaderFilter().doFilter(request, response,
                (req, res) -> filter.doFilter(req, res, new MockFilterChain()));
        return response.getStatus() == 200;
    }

    @Test
    void decidesOncePerRequest() throws Exception {
        int[] lookups = new int[1];
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/v1/interviews") {
            @Override
            public HttpSession getSession(boolean create) {
                lookups[0]++;
                return super.getSession(create);
            }
        };
        filter.doFilter(request, new MockHttpServletResponse(), new MockFilterChain());
        assertThat(lookups[0]).isEqualTo(1);
    }

    /** How many of 20 such requests get through. */
    private int allowed(String method, String path, boolean withSession) throws Exception {
        int count = 0;
        for (int i = 0; i < 20; i++) {
            MockHttpServletRequest request = new MockHttpServletRequest(method, path);
            if (withSession) {
                request.getSession(true);
            }
            MockHttpServletResponse response = new MockHttpServletResponse();
            filter.doFilter(request, response, new MockFilterChain());
            if (response.getStatus() == 200) {
                count++;
            }
        }
        return count;
    }
}
