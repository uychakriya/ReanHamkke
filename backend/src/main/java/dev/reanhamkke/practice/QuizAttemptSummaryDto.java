package dev.reanhamkke.practice;

import java.time.Instant;

public record QuizAttemptSummaryDto(Long attemptId, Long quizId, Long lessonId, String title, int score,
                                    boolean passed, int passMark, Instant submittedAt) {
    public static QuizAttemptSummaryDto of(QuizAttempt a) {
        return new QuizAttemptSummaryDto(a.getId(), a.getQuizId(), a.getLessonId(), a.getTitle(), a.getScore(),
                a.isPassed(), a.getPassMark(), a.getSubmittedAt());
    }
}
