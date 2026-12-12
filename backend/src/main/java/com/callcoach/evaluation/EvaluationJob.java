package com.callcoach.evaluation;

import java.util.UUID;

/** One claimed attempt. {@code attempt} also proves ownership: a worker that lost its lease cannot save its result. */
public record EvaluationJob(UUID id, UUID interviewId, UUID userId, int attempt) {
}
