package com.callcoach.realtime.session;

import java.util.UUID;

import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.Persona;

/** The fixed facts of one interview that a live session needs, read once when the session opens. */
public record SessionSpec(UUID interviewId, UUID userId, InterviewType type, String targetRole, Seniority seniority,
                          Difficulty difficulty, int durationMinutes, Persona persona) {
}
