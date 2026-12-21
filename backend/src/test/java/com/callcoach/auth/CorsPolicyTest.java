package com.callcoach.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.mock.web.MockFilterChain;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.filter.CorsFilter;

import com.callcoach.common.config.CorsProperties;

class CorsPolicyTest {

    private static final String FRONTEND = "https://app.example.com";

    private static MockHttpServletResponse preflight(List<String> allowed, String path, String origin) throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("OPTIONS", path);
        request.addHeader("Origin", origin);
        request.addHeader("Access-Control-Request-Method", "POST");
        request.addHeader("Access-Control-Request-Headers", "content-type,x-csrf-token");
        MockHttpServletResponse response = new MockHttpServletResponse();
        new CorsFilter(CorsPolicy.source(new CorsProperties(allowed))).doFilter(request, response, new MockFilterChain());
        return response;
    }

    @Test
    void theConfiguredOriginMayCallWithCredentials() throws Exception {
        for (String path : List.of("/api/v1/interviews", "/actuator/health")) {
            MockHttpServletResponse response = preflight(List.of("https://other.example.com", " " + FRONTEND), path, FRONTEND);
            assertThat(response.getStatus()).isEqualTo(200);
            assertThat(response.getHeader("Access-Control-Allow-Origin")).isEqualTo(FRONTEND);
            assertThat(response.getHeader("Access-Control-Allow-Credentials")).isEqualTo("true");
            assertThat(response.getHeader("Access-Control-Allow-Headers")).containsIgnoringCase("x-csrf-token");
        }
    }

    @Test
    void anUnlistedOriginIsRefused() throws Exception {
        MockHttpServletResponse response = preflight(List.of(FRONTEND), "/api/v1/interviews", "https://evil.example.com");
        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getHeader("Access-Control-Allow-Origin")).isNull();
    }

    @Test
    void withNoOriginsNothingIsAllowedOrBlocked() throws Exception {
        MockHttpServletResponse response = preflight(List.of(""), "/api/v1/interviews", FRONTEND);
        assertThat(response.getStatus()).isEqualTo(200);
        assertThat(response.getHeader("Access-Control-Allow-Origin")).isNull();
    }

    @Test
    void aWildcardIsRejectedAtStartup() {
        assertThatThrownBy(() -> new CorsProperties(List.of("*"))).isInstanceOf(IllegalArgumentException.class);
    }
}
