package com.callcoach.interview.api;

import java.util.Arrays;
import java.util.List;
import java.util.function.Function;

/** Everything the setup page offers (FR-10, FR-11), so the frontend never hard-codes the choices. */
public record InterviewOptionsResponse(
        List<Option> types,
        List<Option> seniorities,
        List<Option> difficulties,
        List<Integer> durationsMinutes,
        int targetRoleMaxLength,
        List<PersonaResponse> personas) {

    public record Option(String value, String label) {

        static <E extends Enum<E>> List<Option> of(Class<E> type, Function<E, String> label) {
            return Arrays.stream(type.getEnumConstants()).map(e -> new Option(e.name(), label.apply(e))).toList();
        }
    }
}
