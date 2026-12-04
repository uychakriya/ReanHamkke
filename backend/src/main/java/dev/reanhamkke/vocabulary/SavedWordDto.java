package dev.reanhamkke.vocabulary;

import java.time.Instant;

public record SavedWordDto(VocabularyDto word, int repetitions, int intervalDays, double easeFactor,
                           Instant nextReviewAt, Instant lastReviewedAt, String lastRating) {}
