package com.callcoach.common.logging;

import java.util.Map;
import java.util.UUID;

import org.slf4j.MDC;

/**
 * Ids that every log line carries while a piece of work runs, whichever class writes it: the web request, and the
 * interview. Only ids go in here, never names, emails or answers. The log pattern is in application.yml.
 */
public final class LogContext {

    static final String REQUEST = "request";
    static final String INTERVIEW = "interview";

    private LogContext() {
    }

    /** Runs {@code work} with the interview's id on its log lines. */
    public static void withInterview(UUID interviewId, Runnable work) {
        String before = MDC.get(INTERVIEW);
        MDC.put(INTERVIEW, interviewId.toString());
        try {
            work.run();
        } finally {
            restore(INTERVIEW, before);
        }
    }

    /** The same work, with the ids of the calling thread: for handing it to another thread. */
    public static Runnable carry(Runnable work) {
        Map<String, String> ids = MDC.getCopyOfContextMap();
        return () -> {
            Map<String, String> before = MDC.getCopyOfContextMap();
            replace(ids);
            try {
                work.run();
            } finally {
                replace(before);
            }
        };
    }

    private static void replace(Map<String, String> ids) {
        if (ids == null) {
            MDC.clear();
        } else {
            MDC.setContextMap(ids);
        }
    }

    private static void restore(String key, String value) {
        if (value == null) {
            MDC.remove(key);
        } else {
            MDC.put(key, value);
        }
    }
}
