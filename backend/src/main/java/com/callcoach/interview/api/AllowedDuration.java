package com.callcoach.interview.api;

import java.lang.annotation.Documented;
import java.lang.annotation.ElementType;
import java.lang.annotation.Retention;
import java.lang.annotation.RetentionPolicy;
import java.lang.annotation.Target;

import jakarta.validation.Constraint;
import jakarta.validation.Payload;

/** The value must be one of {@link com.callcoach.interview.domain.InterviewSpec#ALLOWED_DURATIONS_MINUTES}. */
@Documented
@Constraint(validatedBy = AllowedDurationValidator.class)
@Target({ElementType.FIELD, ElementType.PARAMETER, ElementType.RECORD_COMPONENT})
@Retention(RetentionPolicy.RUNTIME)
public @interface AllowedDuration {

    String message() default "must be 10, 20, 30 or 45 minutes";

    Class<?>[] groups() default {};

    Class<? extends Payload>[] payload() default {};
}
