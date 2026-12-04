package dev.reanhamkke.practice;

import dev.reanhamkke.curriculum.CurriculumAccess;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

import java.util.*;

/** Maps weak topics to the first published lesson (in curriculum order) that teaches them. */
@Service
public class RecommendationService {
    private final CurriculumAccess access;
    private final LessonRepository lessons;
    private final JdbcTemplate jdbc;

    public RecommendationService(CurriculumAccess access, LessonRepository lessons, JdbcTemplate jdbc) {
        this.access = access;
        this.lessons = lessons;
        this.jdbc = jdbc;
    }

    public Optional<AssessmentResultDto.Recommendation> recommend(Long languageId, List<WeakTopicDto> weak,
                                                                  List<Exercise> missed) {
        if (weak.isEmpty() || languageId == null) return Optional.empty();
        WeakTopicDto top = weak.get(0);
        List<Long> order = access.orderedPublishedLessonIds(languageId);
        if (order.isEmpty()) return Optional.empty();
        Set<Long> candidates = new HashSet<>(jdbc.queryForList(
                "SELECT DISTINCT lesson_id FROM exercises WHERE lesson_id IS NOT NULL AND status = 'PUBLISHED' "
                        + "AND lower(topic) = lower(?)", Long.class, top.topic()));
        Long pick = first(order, candidates);
        if (pick == null) {
            String like = "%" + top.topic().toLowerCase(Locale.ROOT) + "%";
            candidates = new HashSet<>(jdbc.queryForList("""
                    SELECT l.id FROM lessons l WHERE lower(l.title) LIKE ? OR lower(coalesce(l.subtitle, '')) LIKE ?
                    UNION
                    SELECT lg.lesson_id FROM lesson_grammar_topics lg JOIN grammar_topics g ON g.id = lg.grammar_topic_id
                    WHERE lower(g.title) LIKE ? OR lower(g.pattern) LIKE ?
                    """, Long.class, like, like, like, like));
            pick = first(order, candidates);
        }
        if (pick == null) {
            Exercise sample = missed.stream().filter(e -> e.getTopic().equalsIgnoreCase(top.topic())).findFirst()
                    .orElse(missed.isEmpty() ? null : missed.get(0));
            if (sample != null) {
                Set<Long> sameSkill = new HashSet<>(jdbc.queryForList(
                        "SELECT id FROM lessons WHERE skill = ?", Long.class, sample.getSkill().name()));
                pick = first(order, sameSkill);
            }
        }
        if (pick == null) return Optional.empty();
        Lesson l = lessons.findById(pick).orElseThrow();
        String reason = "You missed %d question%s on \"%s\". Revise this lesson, then try again."
                .formatted(top.missed(), top.missed() == 1 ? "" : "s", top.topic());
        return Optional.of(new AssessmentResultDto.Recommendation(l.getId(), l.getTitle(), reason));
    }

    private static Long first(List<Long> order, Set<Long> candidates) {
        for (Long id : order) if (candidates.contains(id)) return id;
        return null;
    }
}
