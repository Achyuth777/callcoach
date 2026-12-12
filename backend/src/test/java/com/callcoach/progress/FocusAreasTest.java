package com.callcoach.progress;

import static org.assertj.core.api.Assertions.assertThat;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Stream;

import org.junit.jupiter.api.Test;

import com.callcoach.evaluation.rubric.Rubric.Criterion;
import com.callcoach.interview.domain.Seniority;
import com.callcoach.progress.Progress.FocusArea;
import com.callcoach.progress.Progress.ScoredInterview;

class FocusAreasTest {

    private static final List<Criterion> CRITERIA = Stream.of("a", "b", "c", "d")
            .map(key -> new Criterion(key, key, key, Map.of())).toList();

    @Test
    void listsTheThreeLowestAveragesLowestFirst() {
        List<FocusArea> areas = FocusAreas.of(CRITERIA, List.of(scores(4, 2, 3, 5), scores(4, 1, 4, 4), scores(4, 1, 3, 5)));

        assertThat(areas).extracting(area -> area.criterion().key()).containsExactly("b", "c", "a");
        assertThat(areas).extracting(FocusArea::averageScore)
                .containsExactly(new BigDecimal("1.3"), new BigDecimal("3.3"), new BigDecimal("4.0"));
        assertThat(areas).allMatch(area -> area.interviews() == 3);
    }

    @Test
    void looksOnlyAtTheLatestFiveInterviews() {
        ScoredInterview old = scores(1, 5, 5, 5);
        ScoredInterview recent = scores(5, 3, 5, 5);

        assertThat(FocusAreas.of(CRITERIA, List.of(old, recent, recent, recent, recent, recent)))
                .extracting(area -> area.criterion().key()).containsExactly("b");
    }

    @Test
    void tiesKeepTheRubricOrderAndMissingScoresAreSkipped() {
        ScoredInterview withoutD = new ScoredInterview(UUID.randomUUID(), Instant.EPOCH, "PM", Seniority.MID,
                BigDecimal.ONE, Map.of("a", 2, "b", 2, "c", 2));

        assertThat(FocusAreas.of(CRITERIA, List.of(withoutD)))
                .extracting(area -> area.criterion().key()).containsExactly("a", "b", "c");
        assertThat(FocusAreas.of(CRITERIA, List.of())).isEmpty();
    }

    private static ScoredInterview scores(int a, int b, int c, int d) {
        return new ScoredInterview(UUID.randomUUID(), Instant.EPOCH, "PM", Seniority.MID, BigDecimal.ONE,
                Map.of("a", a, "b", b, "c", c, "d", d));
    }
}
