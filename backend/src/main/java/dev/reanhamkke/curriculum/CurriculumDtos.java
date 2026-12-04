package dev.reanhamkke.curriculum;

import com.fasterxml.jackson.annotation.JsonUnwrapped;
import dev.reanhamkke.common.Skill;
import dev.reanhamkke.vocabulary.VocabularyDto;

import java.util.List;
import java.util.Map;

public final class CurriculumDtos {
    private CurriculumDtos() {}

    public record LessonSummaryDto(Long id, String title, String subtitle, int orderIndex, Skill skill,
                                   int estimatedMinutes, LessonState state) {}

    public record CourseSummaryDto(Long id, String code, String title, String description, int orderIndex,
                                   int estimatedMinutes, int lessonCount, int completedLessons, int progressPercent,
                                   LessonState state, List<LessonSummaryDto> lessons) {}

    public record QuizRefDto(Long id, String title, int passMark, Integer timeLimitSeconds, int questionCount) {}

    public record CourseDetailDto(@JsonUnwrapped CourseSummaryDto summary, Long pathId, String pathTitle,
                                  QuizRefDto quiz) {}

    public record LearningPathDto(Long id, String title, String description, String levelCode, String levelName,
                                  String languageCode, List<String> objectives, int courseCount, int lessonCount,
                                  int completedLessons, int progressPercent, List<CourseSummaryDto> courses) {}

    public record LessonSectionDto(Long id, LessonSection.Type type, String title, int orderIndex, String body,
                                   Map<String, Object> data, String mediaUrl) {}

    public record RefDto(Long id, String title) {}

    public record GrammarTopicDto(Long id, String title, String pattern, String summary) {}

    public record LessonDetailDto(Long id, String title, String subtitle, Skill skill, LessonState state,
                                  Long courseId, String courseCode, String courseTitle, String pathTitle,
                                  String levelName, String languageName, int orderIndex, int lessonCountInCourse,
                                  int estimatedMinutes, List<RefDto> prerequisites, List<LessonSectionDto> sections,
                                  List<VocabularyDto> vocabulary, List<GrammarTopicDto> grammarTopics,
                                  int exerciseCount, int passMark, Long courseQuizId, Long prevLessonId,
                                  Long nextLessonId) {}

    public record CompleteResultDto(Long lessonId, boolean completed, int courseProgressPercent,
                                    List<Long> unlockedLessonIds, Long nextLessonId) {}

    public static int percent(long part, long total) {
        return total <= 0 ? 0 : (int) Math.round(100.0 * part / total);
    }
}
