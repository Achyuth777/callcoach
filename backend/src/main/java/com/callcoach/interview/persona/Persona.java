package com.callcoach.interview.persona;

import java.util.List;
import java.util.Set;

/**
 * An interviewer persona (FR-11), loaded from {@code resources/personas/<key>.yaml}.
 *
 * @param style      how the interviewer behaves; drives prompt tone (Phase 4) and avatar intensity (Phase 6)
 * @param voiceHints preferred browser voice names, best first; the browser picks the first one it has
 * @param avatarKey  which avatar model to show (Phase 6)
 */
public record Persona(String key, String name, String style, String description, List<String> voiceHints,
                      String avatarKey) {

    public static final Set<String> STYLES = Set.of("friendly", "neutral", "demanding");

    public Persona {
        voiceHints = List.copyOf(voiceHints);
    }
}
