package dev.reanhamkke.practice;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

/** A submitted assessment: a course quiz (kind QUIZ) or a lesson practice set (kind LESSON_PRACTICE). */
@Entity
@Table(name = "quiz_attempts")
public class QuizAttempt {
    public enum Kind { QUIZ, LESSON_PRACTICE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Kind kind;
    @Column(name = "quiz_id")
    private Long quizId;
    @Column(name = "lesson_id")
    private Long lessonId;
    @Column(nullable = false)
    private String title;
    private int score;
    @Column(name = "correct_count")
    private int correctCount;
    @Column(name = "total_count")
    private int totalCount;
    private boolean passed;
    @Column(name = "pass_mark")
    private int passMark;
    @Column(name = "duration_seconds")
    private Integer durationSeconds;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<Object> answers = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<QuestionResultDto> results = new ArrayList<>();
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "weak_topics", nullable = false, columnDefinition = "jsonb")
    private List<WeakTopicDto> weakTopics = new ArrayList<>();
    @Column(name = "submitted_at", nullable = false)
    private Instant submittedAt;

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Kind getKind() { return kind; }
    public void setKind(Kind kind) { this.kind = kind; }
    public Long getQuizId() { return quizId; }
    public void setQuizId(Long quizId) { this.quizId = quizId; }
    public Long getLessonId() { return lessonId; }
    public void setLessonId(Long lessonId) { this.lessonId = lessonId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public int getScore() { return score; }
    public void setScore(int score) { this.score = score; }
    public int getCorrectCount() { return correctCount; }
    public void setCorrectCount(int correctCount) { this.correctCount = correctCount; }
    public int getTotalCount() { return totalCount; }
    public void setTotalCount(int totalCount) { this.totalCount = totalCount; }
    public boolean isPassed() { return passed; }
    public void setPassed(boolean passed) { this.passed = passed; }
    public int getPassMark() { return passMark; }
    public void setPassMark(int passMark) { this.passMark = passMark; }
    public Integer getDurationSeconds() { return durationSeconds; }
    public void setDurationSeconds(Integer durationSeconds) { this.durationSeconds = durationSeconds; }
    public List<Object> getAnswers() { return answers; }
    public void setAnswers(List<Object> answers) { this.answers = answers; }
    public List<QuestionResultDto> getResults() { return results; }
    public void setResults(List<QuestionResultDto> results) { this.results = results; }
    public List<WeakTopicDto> getWeakTopics() { return weakTopics; }
    public void setWeakTopics(List<WeakTopicDto> weakTopics) { this.weakTopics = weakTopics; }
    public Instant getSubmittedAt() { return submittedAt; }
    public void setSubmittedAt(Instant submittedAt) { this.submittedAt = submittedAt; }
}
