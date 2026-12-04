package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.ApiError;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.language.*;
import dev.reanhamkke.progress.LearningProgress;
import dev.reanhamkke.progress.LearningProgressRepository;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.*;
import java.util.stream.Collectors;

/**
 * Visibility and locking rules for learners: only PUBLISHED lessons in PUBLISHED courses of PUBLISHED paths of
 * active languages are visible; a lesson is LOCKED until all its published prerequisites are COMPLETED.
 */
@Component
public class CurriculumAccess {
    private static final String PUBLISHED_LESSONS_SQL = """
            SELECT l.id FROM lessons l
              JOIN courses c ON c.id = l.course_id
              JOIN learning_paths p ON p.id = c.path_id
              JOIN languages g ON g.id = p.language_id
            WHERE l.status = 'PUBLISHED' AND c.status = 'PUBLISHED' AND p.status = 'PUBLISHED' AND g.active
            """;

    private final JdbcTemplate jdbc;
    private final LessonRepository lessons;
    private final CourseRepository courses;
    private final LearningPathRepository paths;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LearningProgressRepository progress;

    public CurriculumAccess(JdbcTemplate jdbc, LessonRepository lessons, CourseRepository courses,
                            LearningPathRepository paths, LanguageRepository languages, LearningLevelRepository levels,
                            LearningProgressRepository progress) {
        this.jdbc = jdbc;
        this.lessons = lessons;
        this.courses = courses;
        this.paths = paths;
        this.languages = languages;
        this.levels = levels;
        this.progress = progress;
    }

    public record LessonContext(Lesson lesson, Course course, LearningPath path, Language language, LearningLevel level) {}

    public Set<Long> publishedLessonIds() {
        return new HashSet<>(jdbc.queryForList(PUBLISHED_LESSONS_SQL, Long.class));
    }

    /** Published lessons of a language in curriculum order (path, course, lesson). */
    public List<Long> orderedPublishedLessonIds(Long languageId) {
        return jdbc.queryForList(PUBLISHED_LESSONS_SQL + """
                 AND p.language_id = ?
                ORDER BY p.order_index, p.id, c.order_index, c.id, l.order_index, l.id
                """, Long.class, languageId);
    }

    public LessonContext requireVisibleLesson(Long lessonId) {
        Lesson l = lessons.findById(lessonId).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Lesson"));
        Course c = requireVisibleCourse(l.getCourseId());
        LearningPath p = paths.findById(c.getPathId()).orElseThrow();
        return new LessonContext(l, c, p, languages.findById(p.getLanguageId()).orElseThrow(),
                levels.findById(p.getLevelId()).orElseThrow());
    }

    public Course requireVisibleCourse(Long courseId) {
        Course c = courses.findById(courseId).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Course"));
        LearningPath p = paths.findById(c.getPathId()).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Course"));
        languages.findById(p.getLanguageId()).filter(Language::isActive)
                .orElseThrow(() -> ApiException.notFound("Course"));
        return c;
    }

    public Map<Long, LearningProgress.State> progressMap(Long userId) {
        return progress.findByUserId(userId).stream()
                .collect(Collectors.toMap(LearningProgress::getLessonId, LearningProgress::getState));
    }

    /** Computes learner states. Must run inside a transaction (prerequisites are lazily loaded). */
    public LessonState stateOf(Lesson l, Map<Long, LearningProgress.State> prog, Set<Long> published) {
        LearningProgress.State s = prog.get(l.getId());
        if (s == LearningProgress.State.COMPLETED) return LessonState.COMPLETED;
        if (s == LearningProgress.State.IN_PROGRESS) return LessonState.IN_PROGRESS;
        boolean locked = l.getPrerequisiteIds().stream()
                .anyMatch(pid -> published.contains(pid) && prog.get(pid) != LearningProgress.State.COMPLETED);
        return locked ? LessonState.LOCKED : LessonState.AVAILABLE;
    }

    public LessonState stateOf(Long userId, Lesson l) {
        return stateOf(l, progressMap(userId), publishedLessonIds());
    }

    /** Throws 423 LESSON_LOCKED when a published prerequisite is not yet completed. */
    public void requireUnlocked(Long userId, Lesson l) {
        if (stateOf(userId, l) == LessonState.LOCKED) {
            Set<Long> published = publishedLessonIds();
            Map<Long, LearningProgress.State> prog = progressMap(userId);
            List<ApiError.RefDto> missing = lessons.findAllById(l.getPrerequisiteIds()).stream()
                    .filter(p -> published.contains(p.getId()) && prog.get(p.getId()) != LearningProgress.State.COMPLETED)
                    .sorted(Comparator.comparing(Lesson::getId))
                    .map(p -> new ApiError.RefDto(p.getId(), p.getTitle())).toList();
            String names = missing.stream().map(r -> "'" + r.title() + "'").collect(Collectors.joining(", "));
            throw new ApiException(HttpStatus.LOCKED, "LESSON_LOCKED", "Complete " + names + " first.")
                    .withPrerequisites(missing);
        }
    }
}
