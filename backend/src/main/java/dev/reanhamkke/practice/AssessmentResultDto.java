package dev.reanhamkke.practice;

import java.time.Instant;
import java.util.List;

public record AssessmentResultDto(Long attemptId, Long assessmentId, String kind, String title, int score,
                                  int correctCount, int totalCount, boolean passed, int passMark,
                                  List<QuestionResultDto> results, List<WeakTopicDto> weakTopics,
                                  Recommendation recommendation, Instant submittedAt) {
    public record Recommendation(Long lessonId, String lessonTitle, String reason) {}
}
