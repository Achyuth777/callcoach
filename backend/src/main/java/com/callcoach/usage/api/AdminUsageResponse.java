package com.callcoach.usage.api;

import java.time.Instant;
import java.util.List;

import com.callcoach.usage.DailyTotals;

/**
 * @param quotaUsedUp the provider refused requests because of its daily limit
 * @param days        the last seven quota days with any use, newest first
 */
public record AdminUsageResponse(long requestsToday, int dailyRequestBudget, boolean quotaUsedUp, Instant resetsAt,
                                 List<DailyTotals> days) {
}
