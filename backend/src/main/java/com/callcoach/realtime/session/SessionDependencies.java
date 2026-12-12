package com.callcoach.realtime.session;

import com.callcoach.ai.llm.InterviewerLlm;
import com.callcoach.ai.llm.LlmProperties;
import com.callcoach.ai.prompt.InterviewerPrompts;
import com.callcoach.realtime.RealtimeProperties;
import com.callcoach.realtime.plan.QuestionPlanner;

/** The collaborators every session shares. */
public record SessionDependencies(InterviewerLlm llm, LlmProperties llmProperties, InterviewerPrompts prompts,
                                  QuestionPlanner planner, SessionStore store, SessionScheduler scheduler,
                                  RealtimeProperties properties) {
}
