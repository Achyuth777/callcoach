package com.callcoach.common.web;

import java.io.IOException;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.core.Ordered;
import org.springframework.core.annotation.Order;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.HandlerExceptionResolver;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;

/**
 * Refuses big request bodies before anything reads them: the API only takes small JSON, and the container has no
 * limit for JSON. Bodies without a declared length are refused too; browsers always declare it.
 */
@Component
@Order(Ordered.HIGHEST_PRECEDENCE + 1) // after RequestLogFilter, so that refusals are logged too
class RequestSizeFilter extends OncePerRequestFilter {

    static final int MAX_BYTES = 64 * 1024;

    private final HandlerExceptionResolver exceptionResolver;

    RequestSizeFilter(@Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver) {
        this.exceptionResolver = exceptionResolver;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        if (request.getContentLengthLong() > MAX_BYTES) {
            exceptionResolver.resolveException(request, response, null, new MaxUploadSizeExceededException(MAX_BYTES));
        } else if (request.getHeader(HttpHeaders.TRANSFER_ENCODING) != null) {
            exceptionResolver.resolveException(request, response, null,
                    new ResponseStatusException(HttpStatus.LENGTH_REQUIRED));
        } else {
            chain.doFilter(request, response);
        }
    }
}
