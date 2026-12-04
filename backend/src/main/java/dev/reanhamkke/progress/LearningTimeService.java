package dev.reanhamkke.progress;

import dev.reanhamkke.common.TimeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.time.LocalDate;

@Service
public class LearningTimeService {
    private final JdbcTemplate jdbc;
    private final TimeService time;

    public LearningTimeService(JdbcTemplate jdbc, TimeService time) {
        this.jdbc = jdbc;
        this.time = time;
    }

    @Transactional
    public void addMinutes(Long userId, int minutes) {
        addMinutes(userId, time.today(), minutes);
    }

    /** Adds today's minutes and, when a lesson is given, the learner's time on that lesson. */
    @Transactional
    public void addMinutes(Long userId, int minutes, Long lessonId) {
        addMinutes(userId, minutes);
        if (lessonId != null && minutes > 0) {
            jdbc.update("UPDATE learning_progress SET minutes_spent = minutes_spent + ?, updated_at = now() "
                    + "WHERE user_id = ? AND lesson_id = ?", minutes, userId, lessonId);
        }
    }

    @Transactional
    public void addMinutes(Long userId, LocalDate date, int minutes) {
        if (minutes <= 0) return;
        jdbc.update("""
                INSERT INTO learning_time (user_id, activity_date, minutes) VALUES (?, ?, ?)
                ON CONFLICT (user_id, activity_date)
                DO UPDATE SET minutes = learning_time.minutes + EXCLUDED.minutes, updated_at = now()
                """, userId, Date.valueOf(date), minutes);
    }
}
