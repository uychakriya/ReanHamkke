package dev.reanhamkke.progress;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

import java.time.Instant;

@Entity
@Table(name = "learning_progress")
public class LearningProgress extends BaseEntity {
    public enum State { IN_PROGRESS, COMPLETED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "language_id", nullable = false)
    private Long languageId;
    @Column(name = "course_id", nullable = false)
    private Long courseId;
    @Column(name = "lesson_id", nullable = false)
    private Long lessonId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private State state;
    @Column(name = "started_at", nullable = false)
    private Instant startedAt;
    @Column(name = "completed_at")
    private Instant completedAt;
    @Column(name = "minutes_spent", nullable = false)
    private int minutesSpent;

    protected LearningProgress() {}

    public LearningProgress(Long userId, Long languageId, Long courseId, Long lessonId, Instant startedAt) {
        this.userId = userId;
        this.languageId = languageId;
        this.courseId = courseId;
        this.lessonId = lessonId;
        this.startedAt = startedAt;
        this.state = State.IN_PROGRESS;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getCourseId() { return courseId; }
    public Long getLessonId() { return lessonId; }
    public State getState() { return state; }
    public Instant getStartedAt() { return startedAt; }
    public Instant getCompletedAt() { return completedAt; }
    public int getMinutesSpent() { return minutesSpent; }
    public void addMinutes(int m) { this.minutesSpent += Math.max(0, m); }
    public void complete(Instant at) {
        if (state != State.COMPLETED) {
            state = State.COMPLETED;
            completedAt = at;
        }
    }
}
