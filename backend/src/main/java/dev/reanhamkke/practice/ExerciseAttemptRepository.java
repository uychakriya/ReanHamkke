package dev.reanhamkke.practice;

import org.springframework.data.jpa.repository.JpaRepository;

public interface ExerciseAttemptRepository extends JpaRepository<ExerciseAttempt, Long> {
    boolean existsByUserIdAndExerciseId(Long userId, Long exerciseId);
}
