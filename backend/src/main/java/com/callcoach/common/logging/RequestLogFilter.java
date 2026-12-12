package com.callcoach.common.logging;

import java.io.IOException;
import java.util.HexFormat;
import java.util.concurrent.ThreadLocalRandom;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.slf4j.MDC;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpMethod;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.servlet.HandlerExceptionResolver;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Gives every request a short id: on its log lines and in the {@code X-Request-Id} response header, which the page shows
 * with a server error. The id is always made here: one sent by the client could put anything into the log.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE)
class RequestLogFilter extends OncePerRequestFilter {

    static final String HEADER = "X-Request-Id";
    private static final long SLOW_MILLIS = 1000;
    private static final Logger log = LoggerFactory.getLogger(RequestLogFilter.class);

    private final HandlerExceptionResolver exceptionResolver;

    RequestLogFilter(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver) {
        this.exceptionResolver = exceptionResolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        String id = HexFormat.of().toHexDigits(ThreadLocalRandom.current().nextInt());
        long start = System.nanoTime();
        MDC.put(LogContext.REQUEST, id);
        response.setHeader(HEADER, id);
        try {
            chain.doFilter(request, response);
        } catch (RuntimeException e) {
            // Failed outside the controllers, e.g. loading the session while the database is down.
            if (response.isCommitted()) {
                throw e;
            }
            exceptionResolver.resolveException(request, response, null, e);
        } finally {
            logOutcome(request, response.getStatus(), (System.nanoTime() - start) / 1_000_000);
            MDC.remove(LogContext.REQUEST);
        }
    }

    /** Changes, refusals and slow requests. Plain reads would only hide them. The query string is never logged. */
    private static void logOutcome(HttpServletRequest request, int status, long millis) {
        String line = "http.request method={} path={} status={} ms={}";
        if (status >= 500) {
            log.warn(line, request.getMethod(), request.getRequestURI(), status, millis);
        } else if (status >= 400 || millis >= SLOW_MILLIS || !HttpMethod.GET.matches(request.getMethod())) {
            log.info(line, request.getMethod(), request.getRequestURI(), status, millis);
        } else {
            log.debug(line, request.getMethod(), request.getRequestURI(), status, millis);
        }
    }
}
