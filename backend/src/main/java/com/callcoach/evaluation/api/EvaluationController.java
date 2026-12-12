package com.callcoach.evaluation.api;

import java.util.UUID;

import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AuthUser;
import com.callcoach.evaluation.EvaluationService;
import com.callcoach.evaluation.EvaluationStatus;
import com.callcoach.evaluation.StoredEvaluation;
import com.callcoach.evaluation.rubric.RubricCatalog;

/** The report of an interview (FR-40 to FR-45). The client polls until the status is final. */
@RestController
@RequestMapping("/api/v1/interviews/{id}/evaluation")
public class EvaluationController {

    private final EvaluationService evaluations;
    private final RubricCatalog rubrics;

    public EvaluationController(EvaluationService evaluations, RubricCatalog rubrics) {
        this.evaluations = evaluations;
        this.rubrics = rubrics;
    }

    @GetMapping
    public EvaluationResponse evaluation(@AuthenticationPrincipal AuthUser principal, @PathVariable UUID id) {
        StoredEvaluation stored = evaluations.get(principal.id(), id);
        if (stored.status() != EvaluationStatus.COMPLETED) {
            return EvaluationResponse.withoutReport(stored);
        }
        return EvaluationResponse.of(stored, rubrics.find(stored.rubricVersion()).orElseThrow(
                () -> new IllegalStateException("Rubric file removed: " + stored.rubricVersion())));
    }

    @PostMapping("/retry")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void retryEvaluation(@AuthenticationPrincipal AuthUser principal, @PathVariable UUID id) {
        evaluations.retry(principal.id(), id);
    }
}
