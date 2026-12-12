package com.callcoach.ai.prompt;

import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.persona.Persona;
import com.callcoach.realtime.plan.QuestionPlan;

/**
 * Everything the interviewer system prompt depends on for one call. The plan, index and time change during the
 * interview, so the prompt is rendered for every call.
 *
 * @param questionIndex the current topic (0-based); at or past the end of the plan the interviewer wraps up
 * @param wrapUpNow     the soft wrap-up point (T − 2 min) has passed
 */
public record InterviewerPromptInput(Persona persona, InterviewType type, String targetRole, Seniority seniority,
                                     Difficulty difficulty, int durationMinutes, QuestionPlan plan, int questionIndex,
                                     int remainingMinutes, boolean wrapUpNow) {
}
