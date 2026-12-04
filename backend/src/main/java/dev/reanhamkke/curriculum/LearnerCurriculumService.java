package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.curriculum.CurriculumDtos.*;
import dev.reanhamkke.language.*;
import dev.reanhamkke.media.MediaService;
import dev.reanhamkke.practice.ExerciseRepository;
import dev.reanhamkke.practice.Quiz;
import dev.reanhamkke.practice.QuizRepository;
import dev.reanhamkke.progress.LearningProgress;
import dev.reanhamkke.progress.LearningProgressRepository;
import dev.reanhamkke.progress.LearningTimeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;

@Service
public class LearnerCurriculumService {
    private final CurriculumAccess access;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LearningPathRepository paths;
    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final GrammarTopicRepository grammar;
    private final ExerciseRepository exercises;
    private final QuizRepository quizzes;
    private final LearningProgressRepository progress;
    private final LearningTimeService learningTime;
    private final dev.reanhamkke.vocabulary.VocabularyService vocabulary;
    private final MediaService media;
    private final TimeService time;
    private final JdbcTemplate jdbc;

    public LearnerCurriculumService(CurriculumAccess access, LanguageRepository languages,
                                    LearningLevelRepository levels, LearningPathRepository paths,
                                    CourseRepository courses, LessonRepository lessons, GrammarTopicRepository grammar,
                                    ExerciseRepository exercises, QuizRepository quizzes,
                                    LearningProgressRepository progress, LearningTimeService learningTime,
                                    dev.reanhamkke.vocabulary.VocabularyService vocabulary, MediaService media,
                                    TimeService time, JdbcTemplate jdbc) {
        this.access = access;
        this.languages = languages;
        this.levels = levels;
        this.paths = paths;
        this.courses = courses;
        this.lessons = lessons;
        this.grammar = grammar;
        this.exercises = exercises;
        this.quizzes = quizzes;
        this.progress = progress;
        this.learningTime = learningTime;
        this.vocabulary = vocabulary;
        this.media = media;
        this.time = time;
        this.jdbc = jdbc;
    }

    private record Ctx(Map<Long, LearningProgress.State> prog, Set<Long> published) {}

    private Ctx ctx(Long userId) {
        return new Ctx(access.progressMap(userId), access.publishedLessonIds());
    }

    private CourseSummaryDto courseSummary(Course c, Ctx ctx) {
        List<Lesson> ls = lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(c.getId(), ContentStatus.PUBLISHED);
        List<LessonSummaryDto> dtos = new ArrayList<>();
        for (int i = 0; i < ls.size(); i++) {
            Lesson l = ls.get(i);
            dtos.add(new LessonSummaryDto(l.getId(), l.getTitle(), l.getSubtitle(), i, l.getSkill(),
                    l.getEstimatedMinutes(), access.stateOf(l, ctx.prog(), ctx.published())));
        }
        int completed = (int) dtos.stream().filter(d -> d.state() == LessonState.COMPLETED).count();
        LessonState state;
        if (!dtos.isEmpty() && completed == dtos.size()) state = LessonState.COMPLETED;
        else if (dtos.stream().anyMatch(d -> d.state() == LessonState.IN_PROGRESS || d.state() == LessonState.COMPLETED))
            state = LessonState.IN_PROGRESS;
        else if (dtos.isEmpty() || dtos.get(0).state() == LessonState.LOCKED) state = LessonState.LOCKED;
        else state = LessonState.AVAILABLE;
        return new CourseSummaryDto(c.getId(), c.getCode(), c.getTitle(), c.getDescription(), c.getOrderIndex(),
                c.getEstimatedMinutes(), dtos.size(), completed, CurriculumDtos.percent(completed, dtos.size()),
                state, dtos);
    }

    @Transactional(readOnly = true)
    public List<LearningPathDto> learningPaths(Long userId, String languageCode) {
        Language lang = languages.findByCode(languageCode == null ? "ko" : languageCode).filter(Language::isActive)
                .orElseThrow(() -> ApiException.notFound("Language"));
        Ctx ctx = ctx(userId);
        return paths.findByLanguageIdAndStatusOrderByOrderIndexAscIdAsc(lang.getId(), ContentStatus.PUBLISHED).stream()
                .map(p -> {
                    LearningLevel level = levels.findById(p.getLevelId()).orElseThrow();
                    List<CourseSummaryDto> cs = courses
                            .findByPathIdAndStatusOrderByOrderIndexAscIdAsc(p.getId(), ContentStatus.PUBLISHED)
                            .stream().map(c -> courseSummary(c, ctx)).toList();
                    int lessonCount = cs.stream().mapToInt(CourseSummaryDto::lessonCount).sum();
                    int completed = cs.stream().mapToInt(CourseSummaryDto::completedLessons).sum();
                    return new LearningPathDto(p.getId(), p.getTitle(), p.getDescription(), level.getCode(),
                            level.getName(), lang.getCode(), p.getObjectives(), cs.size(), lessonCount, completed,
                            CurriculumDtos.percent(completed, lessonCount), cs);
                }).toList();
    }

    @Transactional(readOnly = true)
    public CourseDetailDto course(Long userId, Long courseId) {
        Course c = access.requireVisibleCourse(courseId);
        LearningPath p = paths.findById(c.getPathId()).orElseThrow();
        QuizRefDto quiz = quizzes.findFirstByCourseIdAndStatusOrderByIdAsc(c.getId(), ContentStatus.PUBLISHED)
                .map(this::quizRef).orElse(null);
        return new CourseDetailDto(courseSummary(c, ctx(userId)), p.getId(), p.getTitle(), quiz);
    }

    private QuizRefDto quizRef(Quiz q) {
        return new QuizRefDto(q.getId(), q.getTitle(), q.getPassMark(), q.getTimeLimitSeconds(), q.getQuestionIds().size());
    }

    @Transactional(readOnly = true)
    public LessonDetailDto lesson(Long userId, Long lessonId) {
        CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
        Lesson l = lc.lesson();
        access.requireUnlocked(userId, l);
        Ctx ctx = ctx(userId);
        List<Lesson> siblings = lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(l.getCourseId(),
                ContentStatus.PUBLISHED);
        List<RefDto> prereqs = lessons.findAllById(l.getPrerequisiteIds()).stream()
                .filter(x -> ctx.published().contains(x.getId())).map(x -> new RefDto(x.getId(), x.getTitle())).toList();
        List<LessonSectionDto> sections = l.getSections().stream()
                .sorted(Comparator.comparingInt(LessonSection::getOrderIndex))
                .map(s -> new LessonSectionDto(s.getId(), s.getType(), s.getTitle(), s.getOrderIndex(), s.getBody(),
                        s.getData(), media.urlFor(s.getMediaId()))).toList();
        List<GrammarTopicDto> topics = grammar.findAllById(l.getGrammarTopicIds()).stream()
                .filter(g -> g.getStatus() == ContentStatus.PUBLISHED)
                .map(g -> new GrammarTopicDto(g.getId(), g.getTitle(), g.getPattern(), g.getSummary())).toList();
        List<Long> order = access.orderedPublishedLessonIds(lc.language().getId());
        int idx = order.indexOf(l.getId());
        Long prev = idx > 0 ? order.get(idx - 1) : null;
        Long next = idx >= 0 && idx < order.size() - 1 ? order.get(idx + 1) : null;
        Long quizId = quizzes.findFirstByCourseIdAndStatusOrderByIdAsc(l.getCourseId(), ContentStatus.PUBLISHED)
                .map(Quiz::getId).orElse(null);
        return new LessonDetailDto(l.getId(), l.getTitle(), l.getSubtitle(), l.getSkill(),
                access.stateOf(l, ctx.prog(), ctx.published()), lc.course().getId(), lc.course().getCode(),
                lc.course().getTitle(), lc.path().getTitle(), lc.level().getName(), lc.language().getName(),
                Math.max(0, siblings.indexOf(l)), siblings.size(), l.getEstimatedMinutes(), prereqs, sections,
                vocabulary.toDtos(userId, l.getVocabularyIds()), topics,
                (int) exercises.countByLessonIdAndStatus(l.getId(), ContentStatus.PUBLISHED), l.getPracticePassMark(),
                quizId, prev, next);
    }

    /** Marks a lesson IN_PROGRESS (no-op if already started or completed). Caller must have checked access. */
    @Transactional
    public LearningProgress ensureStarted(Long userId, CurriculumAccess.LessonContext lc) {
        Instant now = time.now();
        LearningProgress p = progress.findByUserIdAndLessonId(userId, lc.lesson().getId())
                .orElseGet(() -> progress.save(new LearningProgress(userId, lc.language().getId(),
                        lc.course().getId(), lc.lesson().getId(), now)));
        jdbc.update("INSERT INTO course_enrollments (user_id, course_id) VALUES (?, ?) ON CONFLICT DO NOTHING",
                userId, lc.course().getId());
        return p;
    }

    @Transactional
    public void start(Long userId, Long lessonId) {
        CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
        access.requireUnlocked(userId, lc.lesson());
        LearningProgress p = ensureStarted(userId, lc);
        p.touch();
    }

    @Transactional
    public CompleteResultDto complete(Long userId, Long lessonId, Integer minutesSpent) {
        CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
        access.requireUnlocked(userId, lc.lesson());
        Set<Long> published = access.publishedLessonIds();
        Map<Long, LearningProgress.State> before = access.progressMap(userId);

        LearningProgress p = ensureStarted(userId, lc);
        p.complete(time.now());
        p.touch();
        if (minutesSpent != null && minutesSpent > 0) {
            int m = Math.min(minutesSpent, 240);
            p.addMinutes(m);
            learningTime.addMinutes(userId, m);
        }
        progress.flush();

        Map<Long, LearningProgress.State> after = new HashMap<>(before);
        after.put(lessonId, LearningProgress.State.COMPLETED);
        List<Long> dependents = jdbc.queryForList(
                "SELECT lesson_id FROM lesson_prerequisites WHERE prerequisite_lesson_id = ?", Long.class, lessonId);
        List<Long> unlocked = new ArrayList<>();
        for (Lesson d : lessons.findAllById(dependents)) {
            if (!published.contains(d.getId())) continue;
            if (access.stateOf(d, before, published) == LessonState.LOCKED
                    && access.stateOf(d, after, published) != LessonState.LOCKED) {
                unlocked.add(d.getId());
            }
        }
        unlocked.sort(Comparator.naturalOrder());

        List<Lesson> courseLessons = lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(lc.course().getId(),
                ContentStatus.PUBLISHED);
        long done = courseLessons.stream().filter(x -> after.get(x.getId()) == LearningProgress.State.COMPLETED).count();
        int pct = CurriculumDtos.percent(done, courseLessons.size());
        if (pct == 100) {
            jdbc.update("UPDATE course_enrollments SET completed_at = coalesce(completed_at, now()) "
                    + "WHERE user_id = ? AND course_id = ?", userId, lc.course().getId());
        }
        List<Long> order = access.orderedPublishedLessonIds(lc.language().getId());
        int idx = order.indexOf(lessonId);
        Long next = idx >= 0 && idx < order.size() - 1 ? order.get(idx + 1) : null;
        return new CompleteResultDto(lessonId, true, pct, unlocked, next);
    }
}
