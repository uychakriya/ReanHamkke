package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.ai.AiSettings;
import dev.reanhamkke.ai.AiSettingsRepository;
import dev.reanhamkke.common.TimeService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.sql.Date;
import java.sql.Timestamp;
import java.time.LocalDate;
import java.util.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminAiService {
    private final AiSettingsRepository settings;
    private final JdbcTemplate jdbc;
    private final TimeService time;

    public AdminAiService(AiSettingsRepository settings, JdbcTemplate jdbc, TimeService time) {
        this.settings = settings;
        this.jdbc = jdbc;
        this.time = time;
    }

    private static AiSettingsDto toDto(AiSettings s) {
        return new AiSettingsDto(s.getProvider(), s.getModel(), s.isEnabled(), new AiFeatures(s.isFeatureExplain(),
                s.isFeatureTranslate(), s.isFeatureCorrectWriting(), s.isFeatureExamples()), s.getRateLimitPerMinute());
    }

    @Transactional(readOnly = true)
    public AiSettingsDto get() {
        return toDto(settings.get());
    }

    public AiSettingsDto update(AiSettingsDto req) {
        AiSettings s = settings.get();
        s.setProvider(req.provider().trim());
        s.setModel(req.model().trim());
        s.setEnabled(req.enabled());
        s.setFeatureExplain(req.features().explain());
        s.setFeatureTranslate(req.features().translate());
        s.setFeatureCorrectWriting(req.features().correctWriting());
        s.setFeatureExamples(req.features().examples());
        s.setRateLimitPerMinute(req.rateLimitPerMinute());
        s.touch();
        return toDto(s);
    }

    @Transactional(readOnly = true)
    public AiUsageDto usage() {
        LocalDate today = time.today();
        String z = time.zone().getId();
        Timestamp since7 = Timestamp.from(time.startOfDay(today.minusDays(6)));
        Long r7 = jdbc.queryForObject("SELECT count(*) FROM ai_usage WHERE created_at >= ?", Long.class, since7);
        Long rToday = jdbc.queryForObject("SELECT count(*) FROM ai_usage WHERE created_at >= ?", Long.class,
                Timestamp.from(time.startOfDay(today)));
        Map<LocalDate, Long> counts = new HashMap<>();
        jdbc.query("SELECT (created_at AT TIME ZONE ?)::date AS d, count(*) FROM ai_usage WHERE created_at >= ? GROUP BY d",
                rs -> { counts.put(rs.getDate(1).toLocalDate(), rs.getLong(2)); }, z, since7);
        List<DayCount> byDay = new ArrayList<>();
        for (int i = 6; i >= 0; i--) {
            LocalDate d = today.minusDays(i);
            byDay.add(new DayCount(d, counts.getOrDefault(d, 0L)));
        }
        List<LessonCount> top = jdbc.query("""
                SELECT u.lesson_id, l.title, count(*) c FROM ai_usage u JOIN lessons l ON l.id = u.lesson_id
                WHERE u.created_at >= ? GROUP BY u.lesson_id, l.title ORDER BY c DESC, l.title LIMIT 5
                """, (rs, i) -> new LessonCount(rs.getLong(1), rs.getString(2), rs.getLong(3)), since7);
        return new AiUsageDto(r7 == null ? 0 : r7, rToday == null ? 0 : rToday, byDay, top);
    }

    @SuppressWarnings("unused")
    private static Date d(LocalDate x) { return Date.valueOf(x); }
}
