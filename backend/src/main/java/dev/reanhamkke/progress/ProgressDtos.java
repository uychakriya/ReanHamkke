package dev.reanhamkke.progress;

import dev.reanhamkke.common.Skill;
import dev.reanhamkke.practice.QuizAttemptSummaryDto;
import dev.reanhamkke.practice.WeakTopicDto;

import java.time.LocalDate;
import java.util.List;

public final class ProgressDtos {
    private ProgressDtos() {}

    public record LanguageRef(String code, String name, String nativeName) {}
    public record LevelRef(String code, String name) {}
    public record ContinueLearning(Long lessonId, String lessonTitle, Long courseId, String courseCode,
                                   String courseTitle, int lessonIndex, int lessonCount, int estimatedMinutes,
                                   int courseProgressPercent) {}
    public record DailyGoal(int goalMinutes, int minutesToday) {}
    public record SkillPercent(Skill skill, String label, int percent) {}
    public record DayMinutes(LocalDate date, String dayLabel, int minutes, boolean today) {}
    public record RecommendedNext(String type, String title, String reason, String weakTopic, Long lessonId,
                                  Long quizId) {}

    public record DashboardDto(String displayName, int streakDays, long xp, LanguageRef language, LevelRef level,
                               ContinueLearning continueLearning, DailyGoal dailyGoal,
                               List<SkillPercent> skillProgress, List<DayMinutes> weeklyLearningTime,
                               int weeklyTotalMinutes, long wordsLearned, long vocabularyDue,
                               List<QuizAttemptSummaryDto> recentQuizResults, RecommendedNext recommendedNext) {}

    public record CoursePercent(Long courseId, String code, String title, int percent) {}

    public record ProgressDto(int completedLessons, int totalLessons, int completedCourses, int totalCourses,
                              Integer averageQuizScore, long totalMinutes, long wordsLearned,
                              List<CoursePercent> courses, List<SkillPercent> skillAccuracy,
                              List<WeakTopicDto> weakTopics) {}
}
