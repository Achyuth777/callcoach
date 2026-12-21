package com.callcoach.auth;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;

import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Limits login, registration and password reset attempts, and new anonymous sessions, per client address. Runs inside the security filter chain only
 * (it is deliberately not a Spring bean, so it is not also registered as a plain servlet filter).
 *
 * <p>The key is the TCP peer address. If the backend is ever put behind a reverse proxy, configure Spring's
 * forwarded-header handling so this is the real client address.
 */
class AuthRateLimitFilter extends OncePerRequestFilter {

    static final String LOGIN_PATH = "/api/v1/auth/login";
    static final String REGISTER_PATH = "/api/v1/auth/register";
    static final String CSRF_PATH = "/api/v1/auth/csrf";
    static final String FORGOT_PATH = "/api/v1/auth/password/forgot";
    static final String RESET_PATH = "/api/v1/auth/password/reset";
    static final String VERIFY_PATH = "/api/v1/auth/email/verify";
    static final String GUEST_PATH = "/api/v1/auth/guest";

    private final TokenBucketRateLimiter loginLimiter;
    private final TokenBucketRateLimiter registerLimiter;
    private final TokenBucketRateLimiter sessionLimiter;
    private final TokenBucketRateLimiter forgotLimiter;
    private final TokenBucketRateLimiter resetLimiter;
    private final TokenBucketRateLimiter guestLimiter;
    private final HandlerExceptionResolver exceptionResolver;

    AuthRateLimitFilter(AuthProperties properties, HandlerExceptionResolver exceptionResolver) {
        Clock clock = Clock.systemUTC();
        this.loginLimiter = new TokenBucketRateLimiter(properties.loginAttemptsPerMinute(), Duration.ofMinutes(1), clock);
        this.registerLimiter = new TokenBucketRateLimiter(properties.registrationsPerHour(), Duration.ofHours(1), clock);
        this.sessionLimiter = new TokenBucketRateLimiter(properties.newSessionsPerMinute(), Duration.ofMinutes(1), clock);
        this.forgotLimiter = new TokenBucketRateLimiter(properties.resetRequestsPerHour(), Duration.ofHours(1), clock);
        this.resetLimiter = new TokenBucketRateLimiter(properties.loginAttemptsPerMinute(), Duration.ofMinutes(1), clock);
        this.guestLimiter = new TokenBucketRateLimiter(properties.guestSessionsPerHour(), Duration.ofHours(1), clock);
        this.exceptionResolver = exceptionResolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        TokenBucketRateLimiter limiter = limiterFor(request);
        if (limiter == null) {
            chain.doFilter(request, response);
            return;
        }
        TokenBucketRateLimiter.Decision decision = limiter.tryAcquire(request.getRemoteAddr());
        if (!decision.allowed()) {
            exceptionResolver.resolveException(request, response, null,
                    new RateLimitExceededException(decision.retryAfterSeconds()));
            return;
        }
        chain.doFilter(request, response);
    }

    /** The one limit that applies to this request, or null for none. */
    private TokenBucketRateLimiter limiterFor(HttpServletRequest request) {
        String path = request.getRequestURI().substring(request.getContextPath().length());
        // First, so that leaving the session cookie out does not lead to the more generous session limit.
        if ("POST".equals(request.getMethod())) {
            if (path.equals(LOGIN_PATH)) {
                return loginLimiter;
            }
            if (path.equals(REGISTER_PATH)) {
                return registerLimiter;
            }
            if (path.equals(GUEST_PATH)) {
                return guestLimiter;
            }
            if (path.equals(FORGOT_PATH)) {
                return forgotLimiter;
            }
            if (path.equals(RESET_PATH) || path.equals(VERIFY_PATH)) {
                return resetLimiter;
            }
        }
        boolean reading = "GET".equals(request.getMethod()) || "HEAD".equals(request.getMethod());
        if (request.getSession(false) == null && (!reading || path.equals(CSRF_PATH))) {
            return sessionLimiter; // the CSRF check stores its token in a new session, even when it refuses
        }
        return null;
    }
}
