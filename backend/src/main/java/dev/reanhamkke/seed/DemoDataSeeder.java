package dev.reanhamkke.seed;

import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.LanguageRepository;
import dev.reanhamkke.practice.*;
import dev.reanhamkke.progress.LearningProgress;
import dev.reanhamkke.progress.LearningProgressRepository;
import dev.reanhamkke.progress.LearningTimeService;
import dev.reanhamkke.progress.ProgressService;
import dev.reanhamkke.user.Role;
import dev.reanhamkke.user.User;
import dev.reanhamkke.user.UserRepository;
import dev.reanhamkke.user.UserService;
import dev.reanhamkke.vocabulary.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;

/**
 * Dev/demo seed: curriculum, the two contract accounts, and a realistic history for the demo learner
 * (relative to "now"). Idempotent. Disable with SEED_ENABLED=false.
 */
@Component
public class DemoDataSeeder implements ApplicationRunner {
    private static final Logger log = LoggerFactory.getLogger(DemoDataSeeder.class);
    public static final String LEARNER_EMAIL = "learner@reanhamkke.dev";
    public static final String ADMIN_EMAIL = "admin@reanhamkke.dev";

    private final boolean enabled;
    private final boolean keepFresh;
    private final CurriculumSeeder curriculum;
    private final UserService userService;
    private final UserRepository users;
    private final LanguageRepository languages;
    private final LearningPathRepository paths;
    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final ExerciseRepository exercises;
    private final LearningProgressRepository progress;
    private final LearningTimeService learningTime;
    private final PracticeService practice;
    private final ProgressService progressService;
    private final VocabularyRepository vocabulary;
    private final VocabularyReviewRepository reviews;
    private final ReviewScheduler scheduler;
    private final TimeService time;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;

    public DemoDataSeeder(@Value("${app.seed.enabled:true}") boolean enabled,
                          @Value("${app.seed.keep-demo-learner-fresh:true}") boolean keepFresh,
                          CurriculumSeeder curriculum, UserService userService, UserRepository users,
                          LanguageRepository languages, LearningPathRepository paths, CourseRepository courses,
                          LessonRepository lessons, ExerciseRepository exercises, LearningProgressRepository progress,
                          LearningTimeService learningTime, PracticeService practice, ProgressService progressService,
                          VocabularyRepository vocabulary, VocabularyReviewRepository reviews,
                          ReviewScheduler scheduler, TimeService time, JdbcTemplate jdbc,
                          PlatformTransactionManager tm) {
        this.enabled = enabled;
        this.keepFresh = keepFresh;
        this.curriculum = curriculum;
        this.userService = userService;
        this.users = users;
        this.languages = languages;
        this.paths = paths;
        this.courses = courses;
        this.lessons = lessons;
        this.exercises = exercises;
        this.progress = progress;
        this.learningTime = learningTime;
        this.practice = practice;
        this.progressService = progressService;
        this.vocabulary = vocabulary;
        this.reviews = reviews;
        this.scheduler = scheduler;
        this.time = time;
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(tm);
    }

    @Override
    public void run(ApplicationArguments args) {
        if (!enabled) return;
        curriculum.seedIfAbsent();
        tx.executeWithoutResult(s -> {
            if (users.findByEmailIgnoreCase(ADMIN_EMAIL).isEmpty()) {
                userService.createUser(ADMIN_EMAIL, "Admin123!", "Dara Pich", Role.USER, Role.ADMIN);
                log.info("Seeded admin account {}", ADMIN_EMAIL);
            }
        });
        Long learnerId = tx.execute(s -> users.findByEmailIgnoreCase(LEARNER_EMAIL).map(User::getId).orElseGet(() -> {
            log.info("Seeded learner account {}", LEARNER_EMAIL);
            return userService.createUser(LEARNER_EMAIL, "Learner123!", "Uy Chakriya", Role.USER).getId();
        }));
        if (progress.findByUserId(learnerId).isEmpty()) {
            tx.executeWithoutResult(s -> seedLearnerHistory(learnerId));
        } else if (keepFresh) {
            tx.executeWithoutResult(s -> keepFresh(learnerId));
        }
    }

    // ---------- demo learner history ----------

    private Instant at(LocalDate date, int hour) {
        return time.startOfDay(date).plus(Duration.ofHours(hour));
    }

    private void seedLearnerHistory(Long userId) {
        LocalDate today = time.today();
        Long langId = languages.findByCode("ko").orElseThrow().getId();
        LearningPath beginner = paths.findByLanguageIdAndStatusOrderByOrderIndexAscIdAsc(langId, ContentStatus.PUBLISHED).get(0);
        List<Course> cs = courses.findByPathIdAndStatusOrderByOrderIndexAscIdAsc(beginner.getId(), ContentStatus.PUBLISHED);
        List<Lesson> c1 = lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(cs.get(0).getId(), ContentStatus.PUBLISHED);
        List<Lesson> c2 = lessons.findByCourseIdAndStatusOrderByOrderIndexAscIdAsc(cs.get(1).getId(), ContentStatus.PUBLISHED);

        // Learning time: a 12-day streak ending today.
        int[] minutes = {10, 25, 18, 30, 12, 22, 15, 20, 14, 16, 11, 19};
        for (int i = 0; i < minutes.length; i++) learningTime.addMinutes(userId, today.minusDays(i), minutes[i]);

        // Course 01 complete, course 02 lesson 1 complete, lesson 2 (은/는) in progress.
        int[] daysAgo = {11, 10, 8, 6};
        for (int i = 0; i < c1.size(); i++) complete(userId, langId, c1.get(i), today.minusDays(daysAgo[Math.min(i, 3)]));
        complete(userId, langId, c2.get(0), today.minusDays(3));
        LearningProgress inProgress = new LearningProgress(userId, langId, c2.get(1).getCourseId(), c2.get(1).getId(),
                at(today.minusDays(1), 20));
        inProgress.addMinutes(8);
        progress.save(inProgress);
        jdbc.update("INSERT INTO course_enrollments (user_id, course_id, enrolled_at, completed_at) VALUES (?,?,?,?),(?,?,?,NULL) "
                        + "ON CONFLICT DO NOTHING", userId, cs.get(0).getId(), java.sql.Timestamp.from(at(today.minusDays(11), 9)),
                java.sql.Timestamp.from(at(today.minusDays(6), 20)), userId, cs.get(1).getId(),
                java.sql.Timestamp.from(at(today.minusDays(3), 9)));

        // Three lesson-practice attempts, scored by the real scoring service.
        Lesson hangul = c1.get(0), greetings = c1.get(2), structure = c2.get(0);
        practiceAttempt(userId, langId, hangul, Set.of(4), at(today.minusDays(9), 19));             // 11/12 = 92 pass
        practiceAttempt(userId, langId, greetings, Set.of(0), at(today.minusDays(5), 19));          // 4/5 = 80 pass
        List<Exercise> sq = exercises.findByLessonIdAndStatusOrderByOrderIndexAscIdAsc(structure.getId(), ContentStatus.PUBLISHED);
        Set<Integer> wrong = new HashSet<>();
        for (int i = 0; i < sq.size(); i++) if (sq.get(i).getTopic().equals("sentence order")) wrong.add(i);
        practiceAttempt(userId, langId, structure, wrong, at(today.minusDays(2), 20));              // 3/5 = 60 fail

        // ~20 saved words, 12 due today.
        List<String> terms = List.of("안녕하세요", "감사합니다", "죄송합니다", "안녕히 가세요", "안녕히 계세요", "네", "아니요",
                "반갑습니다", "물", "집", "밥", "저", "학생", "먹다", "학교", "가다", "선생님", "친구", "책", "커피");
        Instant now = time.now();
        for (int i = 0; i < terms.size(); i++) {
            String term = terms.get(i);
            Vocabulary v = vocabulary.findAll().stream().filter(x -> x.getTerm().equals(term)).findFirst().orElseThrow();
            VocabularyReview r = new VocabularyReview(userId, v.getId(), now);
            if (i >= 8 && i < 12) {
                r.apply(ReviewScheduler.State.initial(), now.minus(Duration.ofHours(i)), null, null); // new, due
            } else {
                ReviewScheduler.State st = ReviewScheduler.State.initial();
                int reps = 1 + (i % 3);
                Instant last = at(today.minusDays(1 + (i % 9)), 21);
                for (int k = 0; k < reps; k++) st = scheduler.schedule(st, ReviewScheduler.Rating.GOOD);
                boolean due = i < 8;
                Instant next = due ? now.minus(Duration.ofHours(1 + i)) : now.plus(Duration.ofDays(i - 11L));
                r.apply(st, next, last, "GOOD");
                for (int k = 0; k < reps; k++) {
                    jdbc.update("INSERT INTO vocabulary_review_log (user_id, vocabulary_id, rating, reviewed_at) VALUES (?,?,?,?)",
                            userId, v.getId(), "GOOD", java.sql.Timestamp.from(last.minus(Duration.ofDays(k))));
                }
            }
            reviews.save(r);
        }
        users.findById(userId).ifPresent(u -> u.setLastActiveAt(now));
        log.info("Seeded demo learner history for {}", LEARNER_EMAIL);
    }

    private void complete(Long userId, Long langId, Lesson l, LocalDate day) {
        LearningProgress p = new LearningProgress(userId, langId, l.getCourseId(), l.getId(), at(day, 18));
        p.addMinutes(l.getEstimatedMinutes());
        p.complete(at(day, 19));
        progress.save(p);
    }

    private void practiceAttempt(Long userId, Long langId, Lesson l, Set<Integer> wrongIdx, Instant at) {
        List<Exercise> qs = exercises.findByLessonIdAndStatusOrderByOrderIndexAscIdAsc(l.getId(), ContentStatus.PUBLISHED);
        List<PracticeService.SubmittedAnswer> answers = new ArrayList<>();
        for (int i = 0; i < qs.size(); i++) {
            answers.add(new PracticeService.SubmittedAnswer(qs.get(i).getId(), DemoAnswers.answer(qs.get(i), !wrongIdx.contains(i))));
        }
        practice.assess(userId, QuizAttempt.Kind.LESSON_PRACTICE, null, l.getId(), l.getTitle() + " — Practice",
                l.getPracticePassMark(), qs, answers, 300 + qs.size() * 20, langId, at);
    }

    /** Shifts the demo learner's dated records forward so the streak and "due today" stay current. */
    private void keepFresh(Long userId) {
        List<LocalDate> dates = progressService.activityDates(userId);
        if (dates.isEmpty()) return;
        long gap = ChronoUnit.DAYS.between(dates.get(0), time.today());
        if (gap <= 0) return;
        int g = (int) gap;
        jdbc.update("UPDATE learning_time SET activity_date = activity_date + 100000 WHERE user_id = ?", userId);
        jdbc.update("UPDATE learning_time SET activity_date = activity_date - 100000 + ? WHERE user_id = ?", g, userId);
        String iv = "make_interval(days => ?)";
        jdbc.update("UPDATE quiz_attempts SET submitted_at = submitted_at + " + iv + " WHERE user_id = ?", g, userId);
        jdbc.update("UPDATE exercise_attempts SET created_at = created_at + " + iv + " WHERE user_id = ?", g, userId);
        jdbc.update("UPDATE learning_progress SET started_at = started_at + " + iv + ", completed_at = completed_at + " + iv
                + ", updated_at = updated_at + " + iv + " WHERE user_id = ?", g, g, g, userId);
        jdbc.update("UPDATE vocabulary_reviews SET next_review_at = next_review_at + " + iv
                + ", last_reviewed_at = last_reviewed_at + " + iv + " WHERE user_id = ?", g, g, userId);
        jdbc.update("UPDATE vocabulary_review_log SET reviewed_at = reviewed_at + " + iv + " WHERE user_id = ?", g, userId);
        jdbc.update("UPDATE course_enrollments SET enrolled_at = enrolled_at + " + iv
                + ", completed_at = completed_at + " + iv + " WHERE user_id = ?", g, g, userId);
        log.info("Shifted demo learner history forward by {} day(s) to keep the demo current", g);
    }
}
