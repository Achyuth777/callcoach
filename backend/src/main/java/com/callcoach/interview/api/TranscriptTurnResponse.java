package com.callcoach.interview.api;

import com.callcoach.interview.domain.TranscriptTurn;

import io.swagger.v3.oas.annotations.media.Schema;

public record TranscriptTurnResponse(int seq, String speaker, String text,
                                     @Schema(types = {"integer", "null"}) Integer startedOffsetMs) {

    static TranscriptTurnResponse of(TranscriptTurn turn) {
        return new TranscriptTurnResponse(turn.seq(), turn.speaker(), turn.text(), turn.startedOffsetMs());
    }
}
