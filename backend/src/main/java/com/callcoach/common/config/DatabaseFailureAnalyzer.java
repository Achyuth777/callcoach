package com.callcoach.common.config;

import java.sql.SQLException;

import org.springframework.boot.diagnostics.AbstractFailureAnalyzer;
import org.springframework.boot.diagnostics.FailureAnalysis;

/**
 * Turns the usual first-time setup mistakes into a short message at startup instead of a page of stack trace.
 * Registered in META-INF/spring.factories.
 */
class DatabaseFailureAnalyzer extends AbstractFailureAnalyzer<SQLException> {

    private static final String SETUP =
            "run the setup script in backend/:  powershell -ExecutionPolicy Bypass -File db\\setup-local.ps1";

    @Override
    protected FailureAnalysis analyze(Throwable rootFailure, SQLException cause) {
        String state = cause.getSQLState() == null ? "" : cause.getSQLState();
        if (state.startsWith("28")) {
            return new FailureAnalysis("PostgreSQL refused the user name or password (DB_USERNAME, DB_PASSWORD).",
                    "If backend/.env is missing or the password is wrong, " + SETUP, cause);
        }
        if (state.equals("3D000")) {
            return new FailureAnalysis("The database in DB_URL does not exist.", "Create it: " + SETUP, cause);
        }
        if (state.startsWith("08")) {
            return new FailureAnalysis("PostgreSQL cannot be reached at the address in DB_URL.",
                    "Start the PostgreSQL service (Windows: Services, postgresql-x64-...), or correct DB_URL in backend/.env.",
                    cause);
        }
        return null; // something else: show it as it is
    }
}
