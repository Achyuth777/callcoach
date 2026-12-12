package com.callcoach.evaluation.domain;

import java.util.List;

import com.callcoach.interview.domain.Difficulty;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.interview.domain.TranscriptTurn;

/** What the evaluator sees of an interview: its settings and the transcript, nothing else about the person. */
public record EvaluationInput(InterviewType type, String targetRole, Seniority seniority, Difficulty difficulty,
                              List<TranscriptTurn> turns) {

    public EvaluationInput {
        turns = List.copyOf(turns);
    }

    public List<TranscriptTurn> candidateTurns() {
        return turns.stream().filter(turn -> "CANDIDATE".equals(turn.speaker())).toList();
    }

    public int candidateWords() {
        return candidateTurns().stream().map(turn -> turn.text().strip())
                .mapToInt(text -> text.isEmpty() ? 0 : text.split("\\s+").length).sum();
    }
}
