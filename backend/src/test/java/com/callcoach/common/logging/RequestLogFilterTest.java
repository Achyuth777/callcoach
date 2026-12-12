package com.callcoach.common.logging;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.slf4j.MDC;
import org.springframework.boot.test.system.CapturedOutput;
import org.springframework.boot.test.system.OutputCaptureExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.servlet.ModelAndView;

@ExtendWith(OutputCaptureExtension.class)
class RequestLogFilterTest {

    private final RequestLogFilter filter = new RequestLogFilter((request, response, handler, error) -> {
        response.setStatus(500);
        return new ModelAndView();
    });
    private final MockHttpServletResponse response = new MockHttpServletResponse();

    @Test
    void makesItsOwnIdAndIgnoresOneFromTheClient() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/v1/interviews");
        request.addHeader("X-Request-Id", "from-the-client");
        String[] duringTheRequest = new String[1];

        filter.doFilter(request, response, (req, res) -> duringTheRequest[0] = MDC.get("request"));

        assertThat(response.getHeader("X-Request-Id")).matches("[0-9a-f]{8}").isEqualTo(duringTheRequest[0]);
        assertThat(MDC.get("request")).isNull();
    }

    @Test
    void logsChangesWithoutTheQueryString(CapturedOutput output) throws Exception {
        MockHttpServletRequest change = new MockHttpServletRequest("POST", "/api/v1/interviews");
        change.setQueryString("secret=1");
        filter.doFilter(change, response, (req, res) -> { });

        assertThat(output).contains("http.request method=POST path=/api/v1/interviews status=200")
                .doesNotContain("secret");
    }

    @Test
    void aFailureBeforeTheControllersStillGetsAnAnswerWithAnId() throws Exception {
        filter.doFilter(new MockHttpServletRequest("GET", "/api/v1/auth/me"), response, (req, res) -> {
            throw new IllegalStateException("database down");
        });
        assertThat(response.getStatus()).isEqualTo(500);
        assertThat(response.getHeader("X-Request-Id")).isNotNull();
    }
}
