package com.callcoach.ai.llm.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class GeminiQuotaTest {

    static final String DAILY = """
            {"error": {"code": 429, "status": "RESOURCE_EXHAUSTED", "details": [
              {"@type": "type.googleapis.com/google.rpc.Help", "links": []},
              {"@type": "type.googleapis.com/google.rpc.QuotaFailure", "violations": [
                {"quotaId": "GenerateRequestsPerDayPerProjectPerModel-FreeTier", "quotaValue": "500"}]}]}}""";

    @Test
    void tellsTheDailyLimitFromTheOneThatPassesSoon() {
        assertThat(GeminiQuota.dailyLimitReached(DAILY)).isTrue();
        assertThat(GeminiQuota.dailyLimitReached(DAILY.replace("PerDay", "PerMinute"))).isFalse();
    }

    @Test
    void anUnknownBodyCountsAsShortTerm() {
        for (String body : new String[] {"", "Too many requests", "{}", "[]", "{\"error\": \"x\"}"}) {
            assertThat(GeminiQuota.dailyLimitReached(body)).as(body).isFalse();
        }
    }
}
