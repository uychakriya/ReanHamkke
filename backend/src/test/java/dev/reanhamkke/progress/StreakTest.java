package dev.reanhamkke.progress;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class StreakTest {
    private final LocalDate today = LocalDate.of(2026, 12, 1);

    @Test
    void countsConsecutiveDaysEndingTodayOrYesterday() {
        assertThat(ProgressService.streak(List.of(today, today.minusDays(1), today.minusDays(2), today.minusDays(4)), today)).isEqualTo(3);
        assertThat(ProgressService.streak(List.of(today.minusDays(1), today.minusDays(2)), today)).isEqualTo(2);
        assertThat(ProgressService.streak(List.of(today.minusDays(2)), today)).isZero();
        assertThat(ProgressService.streak(List.of(), today)).isZero();
    }
}
