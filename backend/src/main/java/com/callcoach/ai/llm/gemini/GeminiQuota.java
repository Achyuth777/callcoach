package com.callcoach.ai.llm.gemini;

import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Reads Gemini's 429 replies. Its free tier has a limit per minute and one per day; only the first passes soon. */
final class GeminiQuota {

    private static final JsonMapper JSON = JsonMapper.builder().build();

    private GeminiQuota() {
    }

    /** True if a violated quota is a daily one, e.g. {@code GenerateRequestsPerDayPerProjectPerModel-FreeTier}. */
    static boolean dailyLimitReached(String body) {
        try {
            for (JsonNode detail : JSON.readTree(body).path("error").path("details")) {
                for (JsonNode violation : detail.path("violations")) {
                    if (violation.path("quotaId").asString("").contains("PerDay")) {
                        return true;
                    }
                }
            }
        } catch (JacksonException notJson) {
            // treated as a short-term limit
        }
        return false;
    }
}
