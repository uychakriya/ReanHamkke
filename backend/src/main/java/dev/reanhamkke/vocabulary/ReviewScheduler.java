package dev.reanhamkke.vocabulary;

/** Spaced-repetition scheduling strategy. SM-2 today; FSRS can implement the same interface later. */
public interface ReviewScheduler {
    enum Rating { AGAIN, HARD, GOOD, EASY }

    record State(int repetitions, int intervalDays, double easeFactor) {
        public static State initial() { return new State(0, 0, 2.5); }
    }

    /** Returns the new state; the next review is {@code intervalDays} days after the review. */
    State schedule(State current, Rating rating);
}
