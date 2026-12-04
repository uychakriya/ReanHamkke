package dev.reanhamkke.vocabulary;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;

/** A saved word and its spaced-repetition state. */
@Entity
@Table(name = "vocabulary_reviews")
public class VocabularyReview extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "vocabulary_id", nullable = false)
    private Long vocabularyId;
    private int repetitions;
    @Column(name = "interval_days")
    private int intervalDays;
    @Column(name = "ease_factor", precision = 4, scale = 2)
    private BigDecimal easeFactor = new BigDecimal("2.50");
    @Column(name = "next_review_at", nullable = false)
    private Instant nextReviewAt;
    @Column(name = "last_reviewed_at")
    private Instant lastReviewedAt;
    @Column(name = "last_rating")
    private String lastRating;

    protected VocabularyReview() {}

    public VocabularyReview(Long userId, Long vocabularyId, Instant nextReviewAt) {
        this.userId = userId;
        this.vocabularyId = vocabularyId;
        this.nextReviewAt = nextReviewAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getVocabularyId() { return vocabularyId; }
    public int getRepetitions() { return repetitions; }
    public int getIntervalDays() { return intervalDays; }
    public double getEaseFactor() { return easeFactor.doubleValue(); }
    public Instant getNextReviewAt() { return nextReviewAt; }
    public Instant getLastReviewedAt() { return lastReviewedAt; }
    public String getLastRating() { return lastRating; }

    public ReviewScheduler.State state() {
        return new ReviewScheduler.State(repetitions, intervalDays, easeFactor.doubleValue());
    }

    public void apply(ReviewScheduler.State s, Instant next, Instant reviewedAt, String rating) {
        this.repetitions = s.repetitions();
        this.intervalDays = s.intervalDays();
        this.easeFactor = BigDecimal.valueOf(s.easeFactor()).setScale(2, RoundingMode.HALF_UP);
        this.nextReviewAt = next;
        this.lastReviewedAt = reviewedAt;
        this.lastRating = rating;
    }
}
