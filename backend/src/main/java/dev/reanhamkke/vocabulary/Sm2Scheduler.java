package dev.reanhamkke.vocabulary;

import org.springframework.stereotype.Component;

/**
 * Classic SuperMemo-2. Rating → quality: AGAIN=1, HARD=3, GOOD=4, EASY=5.
 * q &lt; 3 resets repetitions (interval 1 day); otherwise 1 → 6 → interval × EF.
 * EF' = EF + (0.1 − (5 − q)(0.08 + (5 − q)·0.02)), floored at 1.3.
 */
@Component
public class Sm2Scheduler implements ReviewScheduler {
    static final double MIN_EF = 1.3;

    public static int quality(Rating r) {
        return switch (r) {
            case AGAIN -> 1;
            case HARD -> 3;
            case GOOD -> 4;
            case EASY -> 5;
        };
    }

    @Override
    public State schedule(State s, Rating rating) {
        int q = quality(rating);
        double ef = s.easeFactor() + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
        ef = Math.max(MIN_EF, Math.round(ef * 100.0) / 100.0);
        int reps;
        int interval;
        if (q < 3) {
            reps = 0;
            interval = 1;
        } else {
            reps = s.repetitions() + 1;
            if (reps == 1) interval = 1;
            else if (reps == 2) interval = 6;
            else interval = (int) Math.round(Math.max(1, s.intervalDays()) * s.easeFactor());
        }
        return new State(reps, interval, ef);
    }
}
