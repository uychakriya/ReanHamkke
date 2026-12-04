package dev.reanhamkke.progress;

import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningProgressRepository extends JpaRepository<LearningProgress, Long> {
    List<LearningProgress> findByUserId(Long userId);
    Optional<LearningProgress> findByUserIdAndLessonId(Long userId, Long lessonId);
    List<LearningProgress> findByUserIdAndStateOrderByUpdatedAtDesc(Long userId, LearningProgress.State state);
    long countByUserIdAndState(Long userId, LearningProgress.State state);
}
