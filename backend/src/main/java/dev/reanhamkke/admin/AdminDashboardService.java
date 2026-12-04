package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.curriculum.CurriculumDtos;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Timestamp;
import java.time.LocalDate;
import java.time.format.TextStyle;
import java.util.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
public class AdminDashboardService {
    private final JdbcTemplate jdbc;
    private final TimeService time;

    public AdminDashboardService(JdbcTemplate jdbc, TimeService time) {
        this.jdbc = jdbc;
        this.time = time;
    }

    private long count(String sql, Object... args) {
        Long v = jdbc.queryForObject(sql, Long.class, args);
        return v == null ? 0 : v;
    }

    private static final String LEARNER = "EXISTS (SELECT 1 FROM user_roles ur JOIN roles r ON r.id = ur.role_id "
            + "WHERE ur.user_id = %s AND r.name = 'USER') AND NOT EXISTS (SELECT 1 FROM user_roles ur JOIN roles r "
            + "ON r.id = ur.role_id WHERE ur.user_id = %s AND r.name = 'ADMIN')";

    private static String learner(String col) {
        return LEARNER.formatted(col, col);
    }

    @Transactional(readOnly = true)
    public AdminDashboardDto dashboard() {
        LocalDate today = time.today();
        String z = time.zone().getId();
        LocalDate from14 = today.minusDays(13);
        Timestamp since7 = Timestamp.from(time.startOfDay(today.minusDays(6)));
        Timestamp since14 = Timestamp.from(time.startOfDay(from14));

        // An "activity" is any learning record: time logged, lesson completed, assessment submitted, word reviewed.
        String activity = """
                SELECT user_id, activity_date AS d FROM learning_time WHERE minutes > 0 AND activity_date >= ?::date
                UNION SELECT user_id, (completed_at AT TIME ZONE '%1$s')::date FROM learning_progress WHERE completed_at >= ?
                UNION SELECT user_id, (submitted_at AT TIME ZONE '%1$s')::date FROM quiz_attempts WHERE submitted_at >= ?
                UNION SELECT user_id, (reviewed_at AT TIME ZONE '%1$s')::date FROM vocabulary_review_log WHERE reviewed_at >= ?
                """.formatted(z.replace("'", ""));

        long totalLearners = count("SELECT count(*) FROM users u WHERE u.active AND " + learner("u.id"));
        long active7 = count("SELECT count(DISTINCT a.user_id) FROM (" + activity + ") a WHERE " + learner("a.user_id"),
                java.sql.Date.valueOf(today.minusDays(6)), since7, since7, since7);
        long published = count("SELECT count(*) FROM lessons WHERE status = 'PUBLISHED'");
        long drafts = count("SELECT count(*) FROM lessons WHERE status = 'DRAFT'");
        Double avg = jdbc.queryForObject("SELECT avg(score) FROM quiz_attempts", Double.class);
        long completions7 = count("SELECT count(*) FROM learning_progress WHERE completed_at >= ?", since7);
        long ai7 = count("SELECT count(*) FROM ai_usage WHERE created_at >= ?", since7);

        Map<LocalDate, Long> activeByDay = new HashMap<>();
        jdbc.query("SELECT a.d, count(DISTINCT a.user_id) FROM (" + activity + ") a WHERE " + learner("a.user_id")
                        + " GROUP BY a.d", rs -> { activeByDay.put(rs.getDate(1).toLocalDate(), rs.getLong(2)); },
                java.sql.Date.valueOf(from14), since14, since14, since14);
        Map<LocalDate, Long> completedByDay = new HashMap<>();
        jdbc.query("SELECT (completed_at AT TIME ZONE ?)::date d, count(*) FROM learning_progress WHERE completed_at >= ? GROUP BY d",
                rs -> { completedByDay.put(rs.getDate(1).toLocalDate(), rs.getLong(2)); }, z, since14);
        List<ActivityDay> days = new ArrayList<>();
        for (int i = 13; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            days.add(new ActivityDay(d, d.getDayOfWeek().getDisplayName(TextStyle.SHORT, Locale.ENGLISH),
                    activeByDay.getOrDefault(d, 0L), completedByDay.getOrDefault(d, 0L)));
        }

        // Completion rate = completed (learner, lesson) pairs / (learners who started the course × published lessons).
        List<CoursePerformance> perf = jdbc.query("""
                SELECT c.id, c.code, c.title,
                       (SELECT count(*) FROM lessons l WHERE l.course_id = c.id AND l.status = 'PUBLISHED') AS lessons,
                       (SELECT count(DISTINCT lp.user_id) FROM learning_progress lp WHERE lp.course_id = c.id) AS learners,
                       (SELECT count(*) FROM learning_progress lp JOIN lessons l ON l.id = lp.lesson_id
                         WHERE lp.course_id = c.id AND lp.state = 'COMPLETED' AND l.status = 'PUBLISHED') AS done,
                       (SELECT avg(qa.score) FROM quiz_attempts qa
                         LEFT JOIN quizzes q ON q.id = qa.quiz_id LEFT JOIN lessons l ON l.id = qa.lesson_id
                         WHERE q.course_id = c.id OR l.course_id = c.id) AS avg_score
                FROM courses c JOIN learning_paths p ON p.id = c.path_id
                WHERE c.status = 'PUBLISHED'
                ORDER BY p.order_index, p.id, c.order_index, c.id
                """, (rs, i) -> {
            long lessons = rs.getLong("lessons"), learners = rs.getLong("learners"), done = rs.getLong("done");
            double a = rs.getDouble("avg_score");
            Integer avgScore = rs.wasNull() ? null : (int) Math.round(a);
            return new CoursePerformance(rs.getLong("id"), rs.getString("code"), rs.getString("title"),
                    CurriculumDtos.percent(done, lessons * learners), avgScore);
        });

        List<WeakTopicStat> weak = jdbc.query("""
                SELECT e.topic, count(*) FILTER (WHERE NOT a.correct) AS missed, count(*) AS total
                FROM exercise_attempts a JOIN exercises e ON e.id = a.exercise_id
                WHERE a.created_at >= ?
                GROUP BY e.topic HAVING count(*) FILTER (WHERE NOT a.correct) > 0
                ORDER BY (count(*) FILTER (WHERE NOT a.correct))::float / count(*) DESC, total DESC LIMIT 5
                """, (rs, i) -> new WeakTopicStat(rs.getString(1),
                CurriculumDtos.percent(rs.getLong(2), rs.getLong(3)), rs.getLong(3)),
                Timestamp.from(time.now().minus(java.time.Duration.ofDays(30))));

        List<RecentContent> recent = jdbc.query("""
                SELECT * FROM (
                  SELECT 'LESSON' t, id, title, status, updated_at FROM lessons
                  UNION ALL SELECT 'COURSE', id, title, status, updated_at FROM courses
                  UNION ALL SELECT 'PATH', id, title, status, updated_at FROM learning_paths
                  UNION ALL SELECT 'QUIZ', id, title, status, updated_at FROM quizzes
                ) x ORDER BY updated_at DESC, id DESC LIMIT 8
                """, (rs, i) -> new RecentContent(rs.getString(1), rs.getLong(2), rs.getString(3),
                ContentStatus.valueOf(rs.getString(4)), rs.getTimestamp(5).toInstant()));

        return new AdminDashboardDto(totalLearners, active7, published, drafts,
                avg == null ? null : (int) Math.round(avg), completions7, ai7, days, perf, weak, recent);
    }
}
