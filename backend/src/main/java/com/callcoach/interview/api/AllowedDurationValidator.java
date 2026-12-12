package com.callcoach.interview.api;

import com.callcoach.interview.domain.InterviewSpec;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;

/** Null is left to {@code @NotNull}. */
public class AllowedDurationValidator implements ConstraintValidator<AllowedDuration, Integer> {

    @Override
    public boolean isValid(Integer value, ConstraintValidatorContext context) {
        return value == null || InterviewSpec.ALLOWED_DURATIONS_MINUTES.contains(value);
    }
}
