package dev.reanhamkke.practice;

import dev.reanhamkke.common.ContentStatus;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QuizRepository extends JpaRepository<Quiz, Long> {
    Optional<Quiz> findFirstByCourseIdAndStatusOrderByIdAsc(Long courseId, ContentStatus status);
    List<Quiz> findByCourseIdOrderByIdAsc(Long courseId);
    List<Quiz> findAllByOrderByCourseIdAscIdAsc();
}
