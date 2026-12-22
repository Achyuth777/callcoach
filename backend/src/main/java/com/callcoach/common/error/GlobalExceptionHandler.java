package com.callcoach.common.error;

import com.callcoach.user.domain.GuestRestrictionException;
import java.util.List;
import java.util.Map;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.core.AuthenticationException;
import org.springframework.security.web.csrf.CsrfException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

import com.callcoach.auth.link.InvalidEmailLinkException;
import com.callcoach.common.ratelimit.RateLimitExceededException;
import com.callcoach.evaluation.EvaluationNotFoundException;
import com.callcoach.evaluation.EvaluationNotRetryableException;
import com.callcoach.interview.domain.AnotherInterviewLiveException;
import com.callcoach.interview.domain.ConsentRequiredException;
import com.callcoach.interview.domain.EmailNotVerifiedException;
import com.callcoach.interview.domain.DailyLimitReachedException;
import com.callcoach.interview.domain.InterviewInProgressException;
import com.callcoach.interview.domain.InterviewNotFoundException;
import com.callcoach.interview.domain.InterviewNotStartableException;
import com.callcoach.interview.domain.UnknownPersonaException;
import com.callcoach.user.domain.EmailAlreadyRegisteredException;
import com.callcoach.user.domain.InvalidConsentVersionException;
import com.callcoach.user.domain.InvalidPasswordException;
import com.callcoach.user.domain.UserNotFoundException;

/**
 * Turns every error into an RFC 9457 {@link ProblemDetail} response.
 * Standard Spring MVC errors (400, 404, 405, 415, ...) are handled by the superclass;
 * this class adds field-level validation details and a safe catch-all for unexpected errors.
 */
@RestControllerAdvice
public class GlobalExceptionHandler extends ResponseEntityExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException ex, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, "Request validation failed.");
        problem.setTitle("Invalid request");
        List<Map<String, String>> errors = ex.getBindingResult().getFieldErrors().stream()
                .map(fieldError -> Map.of(
                        "field", fieldError.getField(),
                        "message", fieldError.getDefaultMessage() != null ? fieldError.getDefaultMessage() : "is invalid"))
                .toList();
        problem.setProperty("errors", errors);
        return handleExceptionInternal(ex, problem, headers, HttpStatus.BAD_REQUEST, request);
    }

    /**
     * Same shape as a failed registration for any other reason: the response must not say whether the email is taken.
     * Field-level validation errors stay specific so a malformed request is still easy to fix.
     */
    @ExceptionHandler(EmailAlreadyRegisteredException.class)
    public ProblemDetail handleEmailTaken(EmailAlreadyRegisteredException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Registration failed", "Could not create an account with those details.");
    }

    @ExceptionHandler(InvalidPasswordException.class)
    public ProblemDetail handleInvalidPassword(InvalidPasswordException ex) {
        ProblemDetail problem = problem(HttpStatus.BAD_REQUEST, "Invalid request", "Request validation failed.");
        problem.setProperty("errors", List.of(Map.of("field", "password", "message", ex.getMessage())));
        return problem;
    }

    @ExceptionHandler(InvalidEmailLinkException.class)
    public ProblemDetail handleInvalidEmailLink(InvalidEmailLinkException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Link not valid",
                "This link has expired or was already used. Ask for a new one.");
    }

    @ExceptionHandler(InvalidConsentVersionException.class)
    public ProblemDetail handleInvalidConsent(InvalidConsentVersionException ex) {
        return problem(HttpStatus.BAD_REQUEST, "Consent text changed",
                "The consent text has changed. Reload the page and review it again.");
    }

    @ExceptionHandler(BadCredentialsException.class)
    public ProblemDetail handleBadCredentials(BadCredentialsException ex) {
        return problem(HttpStatus.UNAUTHORIZED, "Sign-in failed", "Invalid email or password.");
    }

    /** Not signed in, session expired, or the account was deleted from another session. */
    @ExceptionHandler({AuthenticationException.class, UserNotFoundException.class})
    public ProblemDetail handleUnauthenticated(Exception ex) {
        return problem(HttpStatus.UNAUTHORIZED, "Sign-in required", "Sign in to continue.");
    }

    @ExceptionHandler(AccessDeniedException.class)
    public ProblemDetail handleAccessDenied(AccessDeniedException ex) {
        if (ex instanceof CsrfException) {
            return problem(HttpStatus.FORBIDDEN, "Invalid CSRF token",
                    "The request is missing a valid CSRF token. Fetch a new one and try again.");
        }
        return problem(HttpStatus.FORBIDDEN, "Forbidden", "You do not have access to this resource.");
    }

    @ExceptionHandler(RateLimitExceededException.class)
    public ResponseEntity<ProblemDetail> handleRateLimited(RateLimitExceededException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, Long.toString(ex.retryAfterSeconds()))
                .body(problem(HttpStatus.TOO_MANY_REQUESTS, "Too many attempts",
                        "Too many attempts. Try again in " + ex.retryAfterSeconds() + " seconds."));
    }

    @ExceptionHandler(InterviewNotFoundException.class)
    public ProblemDetail handleInterviewNotFound(InterviewNotFoundException ex) {
        return problem(HttpStatus.NOT_FOUND, "Interview not found", "This interview does not exist.");
    }

    @ExceptionHandler(EvaluationNotFoundException.class)
    public ProblemDetail handleEvaluationNotFound(EvaluationNotFoundException ex) {
        return problem(HttpStatus.NOT_FOUND, "No report", "This interview has no report.");
    }

    @ExceptionHandler(EvaluationNotRetryableException.class)
    public ProblemDetail handleEvaluationNotRetryable(EvaluationNotRetryableException ex) {
        return problem(HttpStatus.CONFLICT, "Report has not failed", "Only a failed report can be tried again.");
    }

    @ExceptionHandler(InterviewInProgressException.class)
    public ProblemDetail handleInterviewInProgress(InterviewInProgressException ex) {
        return problem(HttpStatus.CONFLICT, "Interview in progress", "End the interview before deleting it.");
    }

    @ExceptionHandler(InterviewNotStartableException.class)
    public ProblemDetail handleNotStartable(InterviewNotStartableException ex) {
        return problem(HttpStatus.CONFLICT, "Interview already started", "This interview has already been started.");
    }

    @ExceptionHandler(AnotherInterviewLiveException.class)
    public ProblemDetail handleAnotherLive(AnotherInterviewLiveException ex) {
        return problem(HttpStatus.CONFLICT, "Another interview in progress",
                "Finish or end your other interview before starting this one.");
    }

    @ExceptionHandler(ConsentRequiredException.class)
    public ProblemDetail handleConsentRequired(ConsentRequiredException ex) {
        return problem(HttpStatus.FORBIDDEN, "Consent required",
                "Review and accept how CallCoach uses your answers before your first interview.");
    }

    @ExceptionHandler(EmailNotVerifiedException.class)
    public ProblemDetail handleEmailNotVerified(EmailNotVerifiedException ex) {
        return problem(HttpStatus.FORBIDDEN, "Email not confirmed", "Please confirm your email address first.");
    }

    @ExceptionHandler(GuestRestrictionException.class)
    public ProblemDetail handleGuestRestriction(GuestRestrictionException ex) {
        return problem(HttpStatus.FORBIDDEN, "Not available in demo mode", ex.getMessage());
    }

    @ExceptionHandler(UnknownPersonaException.class)
    public ProblemDetail handleUnknownPersona(UnknownPersonaException ex) {
        ProblemDetail problem = problem(HttpStatus.BAD_REQUEST, "Invalid request", "Request validation failed.");
        problem.setProperty("errors", List.of(Map.of("field", "personaKey", "message", "is not an available interviewer")));
        return problem;
    }

    @ExceptionHandler(DailyLimitReachedException.class)
    public ResponseEntity<ProblemDetail> handleDailyLimit(DailyLimitReachedException ex) {
        return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                .header(HttpHeaders.RETRY_AFTER, Long.toString(ex.retryAfterSeconds()))
                .body(problem(HttpStatus.TOO_MANY_REQUESTS, "Daily interview limit reached",
                        "You have used all " + ex.limit() + " interviews for today. "
                                + "The limit resets at midnight Pacific time."));
    }

    private static ProblemDetail problem(HttpStatus status, String title, String detail) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, detail);
        problem.setTitle(title);
        return problem;
    }

    /** Last resort: log the cause server-side, never leak internals to the client. */
    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception ex) {
        log.error("Unhandled exception", ex);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(
                HttpStatus.INTERNAL_SERVER_ERROR, "An unexpected error occurred.");
        problem.setTitle("Internal server error");
        return problem;
    }
}
