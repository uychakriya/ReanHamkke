package dev.reanhamkke.vocabulary;

import org.springframework.data.jpa.repository.JpaRepository;

import java.time.Instant;
import java.util.List;
import java.util.Optional;

public interface VocabularyReviewRepository extends JpaRepository<VocabularyReview, Long> {
    Optional<VocabularyReview> findByUserIdAndVocabularyId(Long userId, Long vocabularyId);
    List<VocabularyReview> findByUserIdOrderByCreatedAtDescIdDesc(Long userId);
    List<VocabularyReview> findByUserIdAndNextReviewAtLessThanEqualOrderByNextReviewAtAsc(Long userId, Instant at);
    List<VocabularyReview> findByUserIdAndVocabularyIdIn(Long userId, java.util.Collection<Long> ids);
    long countByUserId(Long userId);
    long countByUserIdAndNextReviewAtLessThanEqual(Long userId, Instant at);
    long countByUserIdAndRepetitionsGreaterThanEqual(Long userId, int reps);
}
