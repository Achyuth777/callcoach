package com.callcoach.realtime.session;

import com.callcoach.ai.llm.LlmRequest.Speaker;

/** One turn as kept in memory and saved to {@code interview_turns}. {@code timing} only for spoken answers. */
public record SessionTurn(int turnId, Speaker speaker, String text, int questionIndex, long startedOffsetMillis,
                          SpeechTiming timing) {

    public SessionTurn(int turnId, Speaker speaker, String text, int questionIndex, long startedOffsetMillis) {
        this(turnId, speaker, text, questionIndex, startedOffsetMillis, null);
    }
}
