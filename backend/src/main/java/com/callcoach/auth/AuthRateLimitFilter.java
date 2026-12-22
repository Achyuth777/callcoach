package com.callcoach.auth;

import java.io.IOException;
import java.time.Clock;
import java.time.Duration;
import java.util.Enumeration;

import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.common.ratelimit.TokenBucketRateLimiter;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.ServletRequest;
import jakarta.servlet.ServletRequestWrapper;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Limits login, registration and password reset attempts, and new anonymous sessions, per client address. Runs inside the security filter chain only
 * (it is deliberately not a Spring bean, so it is not also registered as a plain servlet filter).
 *
 * <p>Each limit is counted twice. First per client address. Behind a proxy that is the first {@code X-Forwarded-For}
 * entry, which a caller can make up: the host only appends to the header. So a second, wider limit counts per last
 * entry, which the host itself wrote. That one may be a proxy many visitors share, so it only stops floods.
 */
class AuthRateLimitFilter extends OncePerRequestFilter {

    static final String LOGIN_PATH = "/api/v1/auth/login";
    static final String REGISTER_PATH = "/api/v1/auth/register";
    static final String CSRF_PATH = "/api/v1/auth/csrf";
    static final String FORGOT_PATH = "/api/v1/auth/password/forgot";
    static final String RESET_PATH = "/api/v1/auth/password/reset";
    static final String VERIFY_PATH = "/api/v1/auth/email/verify";
    static final String GUEST_PATH = "/api/v1/auth/guest";

    /** How many client addresses' worth of requests may come through one proxy. */
    static final int PER_PROXY_FACTOR = 10;

    private final Limit loginLimiter;
    private final Limit registerLimiter;
    private final Limit sessionLimiter;
    private final Limit forgotLimiter;
    private final Limit resetLimiter;
    private final Limit guestLimiter;
    private final HandlerExceptionResolver exceptionResolver;

    AuthRateLimitFilter(AuthProperties properties, HandlerExceptionResolver exceptionResolver) {
        Clock clock = Clock.systemUTC();
        this.loginLimiter = new Limit(properties.loginAttemptsPerMinute(), Duration.ofMinutes(1), clock);
        this.registerLimiter = new Limit(properties.registrationsPerHour(), Duration.ofHours(1), clock);
        this.sessionLimiter = new Limit(properties.newSessionsPerMinute(), Duration.ofMinutes(1), clock);
        this.forgotLimiter = new Limit(properties.resetRequestsPerHour(), Duration.ofHours(1), clock);
        this.resetLimiter = new Limit(properties.loginAttemptsPerMinute(), Duration.ofMinutes(1), clock);
        this.guestLimiter = new Limit(properties.guestSessionsPerHour(), Duration.ofHours(1), clock);
        this.exceptionResolver = exceptionResolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        Limit limiter = limiterFor(request);
        if (limiter == null) {
            chain.doFilter(request, response);
            return;
        }
        TokenBucketRateLimiter.Decision decision = limiter.tryAcquire(request);
        if (!decision.allowed()) {
            exceptionResolver.resolveException(request, response, null,
                    new RateLimitExceededException(decision.retryAfterSeconds()));
            return;
        }
        chain.doFilter(request, response);
    }

    /** The one limit that applies to this request, or null for none. */
    private Limit limiterFor(HttpServletRequest request) {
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

    /** One limit, counted per client address and, more widely, per proxy. */
    private static final class Limit {

        private final TokenBucketRateLimiter perClient;
        private final TokenBucketRateLimiter perProxy;

        Limit(int capacity, Duration refillPeriod, Clock clock) {
            perClient = new TokenBucketRateLimiter(capacity, refillPeriod, clock);
            perProxy = new TokenBucketRateLimiter(capacity * PER_PROXY_FACTOR, refillPeriod, clock);
        }

        TokenBucketRateLimiter.Decision tryAcquire(HttpServletRequest request) {
            TokenBucketRateLimiter.Decision decision = perClient.tryAcquire(request.getRemoteAddr());
            return decision.allowed() ? perProxy.tryAcquire(lastForwardedAddress(request)) : decision;
        }
    }

    /** The last {@code X-Forwarded-For} entry, or the peer address without one. */
    private static String lastForwardedAddress(HttpServletRequest request) {
        ServletRequest original = request; // Spring's forwarded-header filter hides the header in its wrapper
        while (original instanceof ServletRequestWrapper wrapper) {
            original = wrapper.getRequest();
        }
        String last = null;
        Enumeration<String> headers = ((HttpServletRequest) original).getHeaders("X-Forwarded-For");
        while (headers.hasMoreElements()) {
            last = headers.nextElement();
        }
        return last == null ? original.getRemoteAddr() : last.substring(last.lastIndexOf(',') + 1).strip();
    }
}
