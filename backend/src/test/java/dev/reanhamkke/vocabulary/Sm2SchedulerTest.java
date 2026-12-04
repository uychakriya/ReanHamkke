package dev.reanhamkke.vocabulary;

import org.junit.jupiter.api.Test;

import static dev.reanhamkke.vocabulary.ReviewScheduler.Rating.*;
import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.within;

class Sm2SchedulerTest {
    private final Sm2Scheduler sm2 = new Sm2Scheduler();

    @Test
    void ratingMapsToSm2Quality() {
        assertThat(Sm2Scheduler.quality(AGAIN)).isEqualTo(1);
        assertThat(Sm2Scheduler.quality(HARD)).isEqualTo(3);
        assertThat(Sm2Scheduler.quality(GOOD)).isEqualTo(4);
        assertThat(Sm2Scheduler.quality(EASY)).isEqualTo(5);
    }

    @Test
    void goodReviewsFollowOneSixThenEase() {
        var s1 = sm2.schedule(ReviewScheduler.State.initial(), GOOD);
        assertThat(s1.repetitions()).isEqualTo(1);
        assertThat(s1.intervalDays()).isEqualTo(1);
        assertThat(s1.easeFactor()).isCloseTo(2.5, within(1e-9));
        var s2 = sm2.schedule(s1, GOOD);
        assertThat(s2.intervalDays()).isEqualTo(6);
        var s3 = sm2.schedule(s2, GOOD);
        assertThat(s3.repetitions()).isEqualTo(3);
        assertThat(s3.intervalDays()).isEqualTo(15); // round(6 * 2.5)
    }

    @Test
    void easyRaisesEaseAndHardLowersIt() {
        assertThat(sm2.schedule(ReviewScheduler.State.initial(), EASY).easeFactor()).isCloseTo(2.6, within(1e-9));
        assertThat(sm2.schedule(ReviewScheduler.State.initial(), HARD).easeFactor()).isCloseTo(2.36, within(1e-9));
    }

    @Test
    void againResetsRepetitionsAndFloorsEase() {
        var s = new ReviewScheduler.State(4, 30, 1.35);
        var next = sm2.schedule(s, AGAIN);
        assertThat(next.repetitions()).isZero();
        assertThat(next.intervalDays()).isEqualTo(1);
        assertThat(next.easeFactor()).isEqualTo(Sm2Scheduler.MIN_EF);
    }
}
