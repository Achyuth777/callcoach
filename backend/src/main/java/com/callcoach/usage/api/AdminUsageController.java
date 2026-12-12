package com.callcoach.usage.api;

import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.usage.LlmBudget;
import com.callcoach.usage.UsageLedger;

/** FR-62. {@code SecurityConfig} allows {@code /api/v1/admin/**} for the ADMIN role only. */
@RestController
@RequestMapping("/api/v1/admin/usage")
public class AdminUsageController {

    private static final int DAYS = 7;

    private final LlmBudget budget;
    private final UsageLedger ledger;

    public AdminUsageController(LlmBudget budget, UsageLedger ledger) {
        this.budget = budget;
        this.ledger = ledger;
    }

    @GetMapping
    public AdminUsageResponse adminUsage() {
        LlmBudget.Status status = budget.status();
        return new AdminUsageResponse(status.requestsToday(), status.dailyRequests(), status.usedUp(),
                status.day().resetsAt(), ledger.dailyTotals(status.day().date().minusDays(DAYS - 1L)));
    }
}
