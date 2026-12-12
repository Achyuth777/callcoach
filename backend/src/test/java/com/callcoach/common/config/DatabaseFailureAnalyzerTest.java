package com.callcoach.common.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.sql.SQLException;

import org.junit.jupiter.api.Test;
import org.springframework.boot.diagnostics.FailureAnalysis;

class DatabaseFailureAnalyzerTest {

    @Test
    void setupMistakesGetAnInstruction() {
        assertThat(analyze("28P01").getAction()).contains("setup-local.ps1");
        assertThat(analyze("3D000").getAction()).contains("setup-local.ps1");
        assertThat(analyze("08001").getAction()).contains("Start the PostgreSQL service");
    }

    @Test
    void otherDatabaseErrorsAreShownAsTheyAre() {
        assertThat(analyze("42601")).isNull();
        assertThat(analyze(null)).isNull();
    }

    private static FailureAnalysis analyze(String state) {
        return new DatabaseFailureAnalyzer()
                .analyze(new IllegalStateException("startup failed", new SQLException("no", state)));
    }
}
