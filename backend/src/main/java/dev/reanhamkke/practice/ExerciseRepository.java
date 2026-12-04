package dev.reanhamkke.practice;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExerciseRepository extends JpaRepository<Exercise, Long> {
    List<Exercise> findByLessonIdAndStatusOrderByOrderIndexAscIdAsc(Long lessonId, ContentStatus status);
    List<Exercise> findByLessonIdOrderByOrderIndexAscIdAsc(Long lessonId);
    long countByLessonIdAndStatus(Long lessonId, ContentStatus status);
    long countByLessonId(Long lessonId);
}
