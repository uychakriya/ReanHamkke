package dev.reanhamkke.progress;

import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.*;
import dev.reanhamkke.practice.*;
import dev.reanhamkke.progress.ProgressDtos.*;
import dev.reanhamkke.user.User;
import dev.reanhamkke.user.UserService;
import dev.reanhamkke.vocabulary.VocabularyReviewRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.*;

/** Dashboard and progress aggregation. Every number comes from stored learner records. */
@Service
public class ProgressService {
    public static final int XP_PER_LESSON = 10;
    public static final int XP_PER_CORRECT_ANSWER = 1;
    public static final int XP_PER_REVIEW = 2;

    private final JdbcTemplate jdbc;
    private final TimeService time;
    private final UserService users;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LearningPathRepository paths;
    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final CurriculumAccess access;
    private final LearningProgressRepository progress;
    private final QuizAttemptRepository attempts;
    private final VocabularyReviewRepository reviews;
    private final RecommendationService recommendations;

    public ProgressService(JdbcTemplate jdbc, TimeService time, UserService users, LanguageRepository languages,
                           LearningLevelRepository levels, LearningPathRepository paths, CourseRepository courses,
                           LessonRepository lessons, CurriculumAccess access, LearningProgressRepository progress,
                           QuizAttemptRepository attempts, VocabularyReviewRepository reviews,
                           RecommendationService recommendations) {
        this.jdbc = jdbc;
        this.time = time;
        this.users = users;
        this.languages = languages;
        this.levels = levels;
        this.paths = paths;
        this.courses = courses;
        this.lessons = lessons;
        this.access = access;
        this.progress = progress;
        this.attempts = attempts;
        this.reviews = reviews;
        this.recommendations = recommendations;
    }

    // ---------- building blocks (public for tests / admin reuse) ----------

    /** Distinct days with any learning activity, newest first. */
    public List<LocalDate> activityDates(Long userId) {
        String z = time.zone().getId();
        return jdbc.queryForList("""
                SELECT d FROM (
                  SELECT activity_date AS d FROM learning_time WHERE user_id = ? AND minutes > 0
                  UNION SELECT (submitted_at AT TIME ZONE ?)::date FROM quiz_attempts WHERE user_id = ?
                  UNION SELECT (completed_at AT TIME ZONE ?)::date FROM learning_progress
                        WHERE user_id = ? AND completed_at IS NOT NULL
                  UNION SELECT (reviewed_at AT TIME ZONE ?)::date FROM vocabulary_review_log WHERE user_id = ?
                ) x ORDER BY d DESC
                """, Date.class, userId, z, userId, z, userId, z, userId).stream().map(Date::toLocalDate).toList();
    }

    /** Consecutive activity days ending today or yesterday. */
    public static int streak(List<LocalDate> datesDesc, LocalDate today) {
        Set<LocalDate> set = new HashSet<>(datesDesc);
        LocalDate cursor = set.contains(today) ? today : today.minusDays(1);
        int n = 0;
        while (set.contains(cursor)) {
            n++;
            cursor = cursor.minusDays(1);
        }
        return n;
    }

    public long xp(Long userId) {
        Long v = jdbc.queryForObject("""
                SELECT (SELECT count(*) FROM learning_progress WHERE user_id = ? AND state = 'COMPLETED') * ?
                     + (SELECT count(*) FROM exercise_attempts WHERE user_id = ? AND correct) * ?
                     + (SELECT count(*) FROM vocabulary_review_log WHERE user_id = ?) * ?
                """, Long.class, userId, XP_PER_LESSON, userId, XP_PER_CORRECT_ANSWER, userId, XP_PER_REVIEW);
        return v == null ? 0 : v;
    }

    private Map<LocalDate, Integer> minutesByDay(Long userId, LocalDate from, LocalDate to) {
        Map<LocalDate, Integer> m = new HashMap<>();
        jdbc.query("SELECT activity_date, minutes FROM learning_time WHERE user_id = ? AND activity_date BETWEEN ? AND ?",
                rs -> { m.put(rs.getDate(1).toLocalDate(), rs.getInt(2)); }, userId, Date.valueOf(from), Date.valueOf(to));
        return m;
    }

    private Language currentLanguage(User u) {
        Long id = u.getProfile().getCurrentLanguageId();
        return (id == null ? Optional.<Language>empty() : languages.findById(id))
                .or(languages::findFirstByActiveTrueOrderByOrderIndexAscIdAsc).orElse(null);
    }

    private record CourseView(Course course, List<Lesson> lessons) {}

    private List<CourseView> publishedCourses(Long languageId) {
        List<CourseView> out = new ArrayList<>();
        for (LearningPath p : paths.findByLanguageIdAndStatusOrderByOrderIndexAscIdAsc(languageId, ContentStatus.PUBLISHED)) {
            for (Course c : courses.findByPathIdAndStatusOrderByOrderIndexAscIdAsc(p.getId(), ContentStatus.PUBLISHED)) {
                out.add(new CourseView(c, lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(c.getId(),
                        ContentStatus.PUBLISHED)));
            }
        }
        return out;
    }

    // ---------- dashboard ----------

    @Transactional(readOnly = true)
    public DashboardDto dashboard(Long userId) {
        User u = users.require(userId);
        LocalDate today = time.today();
        Language lang = currentLanguage(u);
        LearningLevel level = u.getProfile().getCurrentLevelId() == null ? null
                : levels.findById(u.getProfile().getCurrentLevelId()).orElse(null);

        Map<Long, LearningProgress.State> prog = access.progressMap(userId);
        Set<Long> published = access.publishedLessonIds();
        List<CourseView> cvs = lang == null ? List.of() : publishedCourses(lang.getId());

        ContinueLearning cont = continueLearning(userId, cvs, prog, published);

        Map<LocalDate, Integer> week = minutesByDay(userId, today.minusDays(6), today);
        List<DayMinutes> weekly = new ArrayList<>();
        int weekTotal = 0;
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            int m = week.getOrDefault(d, 0);
            weekTotal += m;
            weekly.add(new DayMinutes(d, d.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH), m, i == 0));
        }

        List<SkillPercent> skills = skillProgress(cvs, prog);

        List<QuizAttempt> all = attempts.findByUserIdOrderBySubmittedAtDescIdDesc(userId);
        List<QuizAttemptSummaryDto> recent = all.stream().limit(3).map(QuizAttemptSummaryDto::of).toList();

        return new DashboardDto(u.getProfile().getDisplayName(), streak(activityDates(userId), today), xp(userId),
                lang == null ? null : new LanguageRef(lang.getCode(), lang.getName(), lang.getNativeName()),
                level == null ? null : new LevelRef(level.getCode(), level.getName()),
                cont, new DailyGoal(u.getProfile().getDailyGoalMinutes(), week.getOrDefault(today, 0)),
                skills, weekly, weekTotal,
                reviews.countByUserIdAndRepetitionsGreaterThanEqual(userId, 1),
                reviews.countByUserIdAndNextReviewAtLessThanEqual(userId, time.now()),
                recent, recommendedNext(all, cont, lang));
    }

    private ContinueLearning continueLearning(Long userId, List<CourseView> cvs, Map<Long, LearningProgress.State> prog,
                                              Set<Long> published) {
        Map<Long, CourseView> byLesson = new HashMap<>();
        cvs.forEach(cv -> cv.lessons().forEach(l -> byLesson.put(l.getId(), cv)));
        Lesson pick = null;
        for (LearningProgress p : progress.findByUserIdAndStateOrderByUpdatedAtDesc(userId, LearningProgress.State.IN_PROGRESS)) {
            if (byLesson.containsKey(p.getLessonId())) {
                pick = byLesson.get(p.getLessonId()).lessons().stream()
                        .filter(l -> l.getId().equals(p.getLessonId())).findFirst().orElse(null);
                break;
            }
        }
        if (pick == null) {
            outer:
            for (CourseView cv : cvs) {
                for (Lesson l : cv.lessons()) {
                    if (access.stateOf(l, prog, published) == LessonState.AVAILABLE) {
                        pick = l;
                        break outer;
                    }
                }
            }
        }
        if (pick == null) return null;
        CourseView cv = byLesson.get(pick.getId());
        int idx = cv.lessons().indexOf(pick) + 1;
        long done = cv.lessons().stream().filter(l -> prog.get(l.getId()) == LearningProgress.State.COMPLETED).count();
        return new ContinueLearning(pick.getId(), pick.getTitle(), cv.course().getId(), cv.course().getCode(),
                cv.course().getTitle(), idx, cv.lessons().size(), pick.getEstimatedMinutes(),
                CurriculumDtos.percent(done, cv.lessons().size()));
    }

    private List<SkillPercent> skillProgress(List<CourseView> cvs, Map<Long, LearningProgress.State> prog) {
        Map<Skill, int[]> agg = new EnumMap<>(Skill.class);
        cvs.forEach(cv -> cv.lessons().forEach(l -> {
            int[] a = agg.computeIfAbsent(l.getSkill(), k -> new int[2]);
            a[1]++;
            if (prog.get(l.getId()) == LearningProgress.State.COMPLETED) a[0]++;
        }));
        return agg.entrySet().stream()
                .map(e -> new SkillPercent(e.getKey(), e.getKey().label(), CurriculumDtos.percent(e.getValue()[0], e.getValue()[1])))
                .toList();
    }

    private RecommendedNext recommendedNext(List<QuizAttempt> newestFirst, ContinueLearning cont, Language lang) {
        Set<String> seen = new HashSet<>();
        for (QuizAttempt a : newestFirst) {
            String key = a.getKind() + ":" + (a.getQuizId() != null ? a.getQuizId() : a.getLessonId());
            if (!seen.add(key)) continue; // only the latest attempt per assessment counts
            if (!a.isPassed() && !a.getWeakTopics().isEmpty() && lang != null) {
                WeakTopicDto top = a.getWeakTopics().get(0);
                var rec = recommendations.recommend(lang.getId(), a.getWeakTopics(), List.of());
                Long lessonId = rec.map(AssessmentResultDto.Recommendation::lessonId).orElse(a.getLessonId());
                String lessonTitle = rec.map(AssessmentResultDto.Recommendation::lessonTitle).orElse(a.getTitle());
                return new RecommendedNext("REVISE", "Revise " + top.topic(),
                        "You scored %d%% on %s (pass mark %d%%). Review \"%s\" and try again."
                                .formatted(a.getScore(), a.getTitle(), a.getPassMark(), lessonTitle),
                        top.topic(), lessonId, a.getQuizId());
            }
            if (seen.size() >= 5) break;
        }
        if (cont != null) {
            return new RecommendedNext("NEXT_LESSON", cont.lessonTitle(),
                    "Next in Course %s · %s (lesson %d of %d)".formatted(cont.courseCode(), cont.courseTitle(),
                            cont.lessonIndex(), cont.lessonCount()), null, cont.lessonId(), null);
        }
        return null;
    }

    // ---------- progress page ----------

    @Transactional(readOnly = true)
    public ProgressDto progress(Long userId) {
        User u = users.require(userId);
        Language lang = currentLanguage(u);
        Map<Long, LearningProgress.State> prog = access.progressMap(userId);
        List<CourseView> cvs = lang == null ? List.of() : publishedCourses(lang.getId());
        int totalLessons = 0, completedLessons = 0, completedCourses = 0;
        List<CoursePercent> coursePercents = new ArrayList<>();
        for (CourseView cv : cvs) {
            int n = cv.lessons().size();
            int done = (int) cv.lessons().stream().filter(l -> prog.get(l.getId()) == LearningProgress.State.COMPLETED).count();
            totalLessons += n;
            completedLessons += done;
            if (n > 0 && done == n) completedCourses++;
            coursePercents.add(new CoursePercent(cv.course().getId(), cv.course().getCode(), cv.course().getTitle(),
                    CurriculumDtos.percent(done, n)));
        }
        Double avg = jdbc.queryForObject("SELECT avg(score) FROM quiz_attempts WHERE user_id = ?", Double.class, userId);
        Long minutes = jdbc.queryForObject("SELECT coalesce(sum(minutes), 0) FROM learning_time WHERE user_id = ?",
                Long.class, userId);

        List<SkillPercent> accuracy = new ArrayList<>();
        jdbc.query("""
                SELECT e.skill, count(*) FILTER (WHERE a.correct), count(*)
                FROM exercise_attempts a JOIN exercises e ON e.id = a.exercise_id
                WHERE a.user_id = ? GROUP BY e.skill
                """, rs -> {
            Skill s = Skill.valueOf(rs.getString(1));
            accuracy.add(new SkillPercent(s, s.label(), CurriculumDtos.percent(rs.getLong(2), rs.getLong(3))));
        }, userId);
        accuracy.sort(Comparator.comparing(SkillPercent::skill));

        List<WeakTopicDto> weak = jdbc.query("""
                SELECT e.topic, count(*) AS missed
                FROM exercise_attempts a JOIN exercises e ON e.id = a.exercise_id
                WHERE a.user_id = ? AND NOT a.correct AND a.created_at >= ?
                GROUP BY e.topic ORDER BY missed DESC, e.topic LIMIT 5
                """, (rs, i) -> new WeakTopicDto(rs.getString(1), rs.getInt(2)), userId,
                Timestamp.from(time.now().minus(java.time.Duration.ofDays(30))));

        return new ProgressDto(completedLessons, totalLessons, completedCourses, cvs.size(),
                avg == null ? null : (int) Math.round(avg), minutes == null ? 0 : minutes,
                reviews.countByUserIdAndRepetitionsGreaterThanEqual(userId, 1), coursePercents, accuracy, weak);
    }
}
