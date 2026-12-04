package dev.reanhamkke.practice;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;

@Entity
@Table(name = "exercise_attempts")
public class ExerciseAttempt {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "exercise_id", nullable = false)
    private Long exerciseId;
    @Column(name = "quiz_attempt_id")
    private Long quizAttemptId;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private AnswerPayload answer;
    @Column(nullable = false)
    private boolean correct;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt;

    protected ExerciseAttempt() {}

    public ExerciseAttempt(Long userId, Long exerciseId, Long quizAttemptId, AnswerPayload answer, boolean correct,
                           Instant createdAt) {
        this.userId = userId;
        this.exerciseId = exerciseId;
        this.quizAttemptId = quizAttemptId;
        this.answer = answer;
        this.correct = correct;
        this.createdAt = createdAt;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getExerciseId() { return exerciseId; }
    public boolean isCorrect() { return correct; }
}
