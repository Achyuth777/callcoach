package com.callcoach.interview.api;

import java.util.List;

import com.callcoach.interview.persona.Persona;

public record PersonaResponse(String key, String name, String style, String description, List<String> voiceHints,
                              String avatarKey) {

    static PersonaResponse of(Persona persona) {
        return new PersonaResponse(persona.key(), persona.name(), persona.style(), persona.description(),
                persona.voiceHints(), persona.avatarKey());
    }

    /** A persona file was removed after interviews used it: keep showing the interview with its key. */
    static PersonaResponse retired(String key) {
        return new PersonaResponse(key, key, "neutral", "This interviewer is no longer available.", List.of(), key);
    }
}
