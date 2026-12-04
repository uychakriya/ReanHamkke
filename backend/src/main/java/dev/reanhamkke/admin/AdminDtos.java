package dev.reanhamkke.admin;

import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import dev.reanhamkke.curriculum.LessonSection;
import dev.reanhamkke.media.MediaDto;
import dev.reanhamkke.practice.QuestionType;
import dev.reanhamkke.user.UserDto;
import com.fasterxml.jackson.annotation.JsonUnwrapped;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;

public final class AdminDtos {
    private AdminDtos() {}

    // ---- languages / levels ----
    public record LanguageUpsert(@NotBlank @Size(max = 10) String code, @NotBlank @Size(max = 100) String name,
                                 @NotBlank @Size(max = 100) String nativeName, Boolean active, Integer orderIndex) {}
    public record AdminLanguageDto(Long id, String code, String name, String nativeName, boolean active, int orderIndex) {}
    public record LevelUpsert(@NotNull Long languageId, @NotBlank @Size(max = 32) String code,
                              @NotBlank @Size(max = 100) String name, @NotNull Integer orderIndex) {}
    public record AdminLevelDto(Long id, Long languageId, String code, String name, int orderIndex) {}

    // ---- paths / courses ----
    public record PathUpsert(@NotNull Long languageId, @NotNull Long levelId, @NotBlank @Size(max = 200) String title,
                             String description, List<@NotBlank String> objectives, Integer orderIndex,
                             ContentStatus status) {}
    public record AdminPathDto(Long id, Long languageId, Long levelId, String languageCode, String levelName,
                               String title, String description, List<String> objectives, int orderIndex,
                               ContentStatus status, int courseCount, Instant createdAt, Instant updatedAt) {}
    public record CourseUpsert(@NotNull Long pathId, @NotBlank @Size(max = 16) String code,
                               @NotBlank @Size(max = 200) String title, String description, Integer orderIndex,
                               @Min(0) Integer estimatedMinutes, ContentStatus status) {}
    public record AdminCourseDto(Long id, Long pathId, String pathTitle, String code, String title, String description,
                                 int orderIndex, int estimatedMinutes, ContentStatus status, int lessonCount,
                                 Instant createdAt, Instant updatedAt) {}

    // ---- grammar topics ----
    public record GrammarTopicUpsert(@NotNull Long languageId, @NotBlank @Size(max = 200) String title,
                                     @Size(max = 200) String pattern, String summary, ContentStatus status) {}
    public record AdminGrammarTopicDto(Long id, Long languageId, String title, String pattern, String summary,
                                       ContentStatus status) {}

    // ---- lessons ----
    public record SectionUpsert(Long id, @NotNull LessonSection.Type type, @NotBlank @Size(max = 200) String title,
                                String body, Map<String, Object> data, Long mediaId) {}
    public record LessonUpsert(@NotNull Long courseId, @NotBlank @Size(max = 200) String title,
                               @Size(max = 300) String subtitle, String summary, @NotNull Skill skill,
                               Integer orderIndex, @NotNull @Min(1) @Max(600) Integer estimatedMinutes,
                               List<Long> prerequisiteLessonIds, List<@Valid SectionUpsert> sections,
                               List<Long> vocabularyIds, List<Long> grammarTopicIds, List<Long> mediaIds) {}
    public record AdminSectionDto(Long id, LessonSection.Type type, String title, String body, Map<String, Object> data,
                                  Long mediaId, int orderIndex, String mediaUrl) {}
    public record AdminLessonDto(Long id, Long courseId, String title, String subtitle, String summary, Skill skill,
                                 int orderIndex, int estimatedMinutes, List<Long> prerequisiteLessonIds,
                                 List<AdminSectionDto> sections, List<Long> vocabularyIds, List<Long> grammarTopicIds,
                                 List<Long> mediaIds, List<dev.reanhamkke.vocabulary.VocabularyDto> vocabulary,
                                 ContentStatus status, String courseCode, String courseTitle,
                                 String pathTitle, String levelName, Instant createdAt, Instant updatedAt,
                                 List<MediaDto> media, int exerciseCount, List<ReadinessChecklist.Item> readiness) {}
    public record AdminLessonSummaryDto(Long id, String title, Long courseId, String courseCode, String courseTitle,
                                        int orderIndex, Skill skill, ContentStatus status, Instant updatedAt,
                                        int sectionCount, int exerciseCount) {}
    public record ReorderRequest(@NotNull List<Long> lessonIds) {}

    // ---- questions / quizzes ----
    public record AdminOptionDto(Long id, @NotBlank @Size(max = 500) String text, boolean correct, String side,
                                 String matchKey, Integer orderPosition) {}
    public record QuestionUpsert(Long id, Integer orderIndex, @NotNull QuestionType type, @NotBlank String prompt,
                                 String instructions, List<@Valid AdminOptionDto> options, String passage,
                                 Long mediaId, @NotBlank @Size(max = 100) String topic, Skill skill,
                                 List<String> acceptedAnswers, String explanation, ContentStatus status) {}
    public record AdminQuestionDto(Long id, int orderIndex, QuestionType type, String prompt, String instructions,
                                   List<AdminOptionDto> options, String passage, Long mediaId, String mediaUrl,
                                   String topic, Skill skill, List<String> acceptedAnswers, String explanation,
                                   ContentStatus status, Long lessonId) {}
    public record QuizUpsert(@NotNull Long courseId, @NotBlank @Size(max = 200) String title,
                             @NotNull @Min(0) @Max(100) Integer passMark, @Min(10) Integer timeLimitSeconds,
                             Boolean shuffleQuestions, ContentStatus status, List<@Valid QuestionUpsert> questions) {}
    public record AdminQuizDto(Long id, Long courseId, String courseTitle, String title, int passMark,
                               Integer timeLimitSeconds, boolean shuffleQuestions, ContentStatus status,
                               List<AdminQuestionDto> questions, Instant updatedAt) {}

    // ---- vocabulary ----
    public record VocabularyUpsert(@NotNull Long languageId, @NotBlank @Size(max = 200) String term,
                                   @Size(max = 200) String romanization, @NotBlank @Size(max = 300) String meaning,
                                   @Size(max = 50) String partOfSpeech, @Size(max = 500) String exampleSentence,
                                   @Size(max = 500) String exampleTranslation, Long audioMediaId, Long imageMediaId,
                                   @Size(max = 100) String topic, ContentStatus status, List<Long> lessonIds) {}
    public record AdminVocabularyDto(Long id, String term, String romanization, String meaning, String partOfSpeech,
                                     String exampleSentence, String exampleTranslation, String audioUrl,
                                     String imageUrl, String topic, boolean saved, Long languageId,
                                     List<Long> lessonIds, Long audioMediaId, Long imageMediaId,
                                     ContentStatus status) {}

    // ---- users ----
    public record AdminUserDto(@JsonUnwrapped UserDto user, Instant lastActiveAt, long completedLessons) {}
    public record ActiveRequest(@NotNull Boolean active) {}
    public record RolesRequest(@NotEmpty List<@NotBlank String> roles) {}

    // ---- AI ----
    public record AiFeatures(boolean explain, boolean translate, boolean correctWriting, boolean examples) {}
    public record AiSettingsDto(@NotBlank String provider, @NotNull String model, @NotNull Boolean enabled,
                                @NotNull AiFeatures features, @NotNull @Min(1) @Max(1000) Integer rateLimitPerMinute) {}
    public record DayCount(LocalDate date, long count) {}
    public record LessonCount(Long lessonId, String title, long count) {}
    public record AiUsageDto(long requests7d, long requestsToday, List<DayCount> byDay, List<LessonCount> topLessons) {}

    // ---- dashboard ----
    public record ActivityDay(LocalDate date, String dayLabel, long activeLearners, long lessonsCompleted) {}
    public record CoursePerformance(Long courseId, String code, String title, int completionRate,
                                    Integer averageQuizScore) {}
    public record WeakTopicStat(String topic, int missRate, long attempts) {}
    public record RecentContent(String type, Long id, String title, ContentStatus status, Instant updatedAt) {}
    public record AdminDashboardDto(long totalLearners, long activeLearners7d, long lessonsPublished, long lessonsDraft,
                                    Integer averageQuizScore, long completions7d, long aiRequests7d,
                                    List<ActivityDay> activityByDay, List<CoursePerformance> coursePerformance,
                                    List<WeakTopicStat> weakTopics, List<RecentContent> recentContent) {}
}
