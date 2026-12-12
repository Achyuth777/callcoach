package com.callcoach.interview.api;

import java.math.BigDecimal;
import java.net.URI;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AuthUser;
import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.Interview;
import com.callcoach.interview.domain.InterviewService;
import com.callcoach.interview.domain.InterviewSpec;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.PersonaCatalog;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;

/** Interview setup, history and transcripts (ARCHITECTURE §7.1). Someone else's interview is always 404. */
@RestController
@RequestMapping("/api/v1")
public class InterviewController {

    private final InterviewService interviews;
    private final PersonaCatalog personas;

    public InterviewController(InterviewService interviews, PersonaCatalog personas) {
        this.interviews = interviews;
        this.personas = personas;
    }

    @GetMapping("/interview-options")
    public InterviewOptionsResponse options() {
        return new InterviewOptionsResponse(
                InterviewOptionsResponse.Option.of(InterviewType.class, InterviewType::label),
                InterviewOptionsResponse.Option.of(Seniority.class, Seniority::label),
                InterviewOptionsResponse.Option.of(Difficulty.class, Difficulty::label),
                InterviewSpec.ALLOWED_DURATIONS_MINUTES,
                InterviewSpec.TARGET_ROLE_MAX_LENGTH,
                personas.all().stream().map(PersonaResponse::of).toList());
    }

    @PostMapping("/interviews")
    public ResponseEntity<InterviewResponse> create(@AuthenticationPrincipal AuthUser principal,
                                                    @Valid @RequestBody CreateInterviewRequest request) {
        Interview interview = interviews.create(principal.id(), request.toSpec());
        return ResponseEntity.created(URI.create("/api/v1/interviews/" + interview.getId())).body(toResponse(interview));
    }

    @GetMapping("/interviews")
    public PageResponse<InterviewSummaryResponse> list(@AuthenticationPrincipal AuthUser principal,
                                                       @RequestParam(required = false) InterviewType type,
                                                       @RequestParam(defaultValue = "0") @Min(0) int page,
                                                       @RequestParam(defaultValue = "20") @Min(1) @Max(50) int size) {
        Page<Interview> found = interviews.list(principal.id(), type, page, size);
        Map<UUID, BigDecimal> scores = interviews.overallScores(found.getContent());
        return PageResponse.of(found, interview -> InterviewSummaryResponse.of(interview,
                persona(interview.getPersonaKey()).name(), scores.get(interview.getId())));
    }

    @GetMapping("/interviews/{id}")
    public InterviewResponse get(@AuthenticationPrincipal AuthUser principal, @PathVariable UUID id) {
        return toResponse(interviews.get(principal.id(), id));
    }

    @GetMapping("/interviews/{id}/transcript")
    public List<TranscriptTurnResponse> transcript(@AuthenticationPrincipal AuthUser principal, @PathVariable UUID id) {
        return interviews.transcript(principal.id(), id).stream().map(TranscriptTurnResponse::of).toList();
    }

    @DeleteMapping("/interviews/{id}")
    public ResponseEntity<Void> delete(@AuthenticationPrincipal AuthUser principal, @PathVariable UUID id) {
        interviews.delete(principal.id(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me/usage")
    public UsageResponse usage(@AuthenticationPrincipal AuthUser principal) {
        return UsageResponse.of(interviews.usage(principal.id()), interviews.llmQuotaAvailable());
    }

    private InterviewResponse toResponse(Interview interview) {
        return InterviewResponse.of(interview, persona(interview.getPersonaKey()));
    }

    private PersonaResponse persona(String key) {
        return personas.find(key).map(PersonaResponse::of).orElseGet(() -> PersonaResponse.retired(key));
    }
}
