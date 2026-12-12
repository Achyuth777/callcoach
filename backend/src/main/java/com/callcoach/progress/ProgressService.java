package com.callcoach.progress;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.callcoach.evaluation.rubric.Rubric.Criterion;
import com.callcoach.evaluation.rubric.RubricCatalog;
import com.callcoach.interview.domain.InterviewType;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.progress.Progress.ScoredInterview;

/** FR-51 and FR-52, computed from the finished reports of the calling user. */
@Service
public class ProgressService {

    /** The latest interviews shown in a trend. */
    static final int MAX_INTERVIEWS = 50;

    private final JdbcClient jdbc;
    private final RubricCatalog rubrics;

    public ProgressService(JdbcClient jdbc, RubricCatalog rubrics) {
        this.jdbc = jdbc;
        this.rubrics = rubrics;
    }

    /** @param type null means the type of the user's latest scored interview */
    @Transactional(readOnly = true)
    public Progress progress(UUID userId, InterviewType type) {
        InterviewType shown = type == null ? latestType(userId) : type;
        List<Criterion> criteria = rubrics.current(shown).criteria();
        List<ScoredInterview> interviews = interviews(userId, shown);
        return new Progress(shown, criteria, interviews, FocusAreas.of(criteria, interviews));
    }

    private InterviewType latestType(UUID userId) {
        return jdbc.sql("""
                        SELECT e.interview_type FROM evaluations e JOIN interviews i ON i.id = e.interview_id
                        WHERE e.user_id = ? AND e.status = 'COMPLETED' ORDER BY i.ended_at DESC LIMIT 1""")
                .param(userId)
                .query(String.class).optional()
                .map(InterviewType::valueOf).orElse(InterviewType.values()[0]);
    }

    /** Ordered by when the interview ended: a report that was retried later does not move. */
    private List<ScoredInterview> interviews(UUID userId, InterviewType type) {
        Map<UUID, Map<String, Integer>> scores = new HashMap<>();
        List<ScoredInterview> newestFirst = new ArrayList<>(jdbc.sql("""
                        SELECT e.id, e.interview_id, e.overall_score, i.ended_at, i.target_role, i.seniority
                        FROM evaluations e JOIN interviews i ON i.id = e.interview_id
                        WHERE e.user_id = ? AND e.interview_type = ? AND e.status = 'COMPLETED'
                        ORDER BY i.ended_at DESC, i.id DESC LIMIT ?""")
                .params(userId, type.name(), MAX_INTERVIEWS)
                .query((rs, row) -> new ScoredInterview(rs.getObject("interview_id", UUID.class),
                        rs.getTimestamp("ended_at").toInstant(), rs.getString("target_role"),
                        Seniority.valueOf(rs.getString("seniority")), rs.getBigDecimal("overall_score"),
                        scores.computeIfAbsent(rs.getObject("id", UUID.class), id -> new HashMap<>())))
                .list());
        if (!scores.isEmpty()) {
            jdbc.sql("SELECT evaluation_id, criterion_key, score FROM evaluation_criteria WHERE evaluation_id IN (:ids)")
                    .param("ids", scores.keySet())
                    .query(rs -> {
                        scores.get(rs.getObject("evaluation_id", UUID.class))
                                .put(rs.getString("criterion_key"), rs.getInt("score"));
                    });
        }
        Collections.reverse(newestFirst);
        return newestFirst;
    }
}
