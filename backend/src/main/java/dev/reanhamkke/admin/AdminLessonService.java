package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.*;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.LearningLevelRepository;
import dev.reanhamkke.media.MediaAsset;
import dev.reanhamkke.media.MediaAssetRepository;
import dev.reanhamkke.media.MediaService;
import dev.reanhamkke.practice.ExerciseRepository;
import dev.reanhamkke.vocabulary.Vocabulary;
import dev.reanhamkke.vocabulary.VocabularyRepository;
import dev.reanhamkke.vocabulary.VocabularyService;
import jakarta.persistence.criteria.Predicate;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminLessonService {
    private final LessonRepository lessons;
    private final CourseRepository courses;
    private final LearningPathRepository paths;
    private final LearningLevelRepository levels;
    private final ExerciseRepository exercises;
    private final MediaAssetRepository mediaRepo;
    private final MediaService media;
    private final JdbcTemplate jdbc;
    private final VocabularyRepository vocabRepo;
    private final VocabularyService vocabulary;

    public AdminLessonService(LessonRepository lessons, CourseRepository courses, LearningPathRepository paths,
                              LearningLevelRepository levels, ExerciseRepository exercises,
                              MediaAssetRepository mediaRepo, MediaService media, JdbcTemplate jdbc,
                              VocabularyRepository vocabRepo, VocabularyService vocabulary) {
        this.vocabRepo = vocabRepo;
        this.vocabulary = vocabulary;
        this.lessons = lessons;
        this.courses = courses;
        this.paths = paths;
        this.levels = levels;
        this.exercises = exercises;
        this.mediaRepo = mediaRepo;
        this.media = media;
        this.jdbc = jdbc;
    }

    Lesson require(Long id) {
        return lessons.findById(id).orElseThrow(() -> ApiException.notFound("Lesson"));
    }

    private long practiceCount(Long lessonId) {
        return exercises.findByLessonIdOrderByOrderIndexAscIdAsc(lessonId).stream()
                .filter(e -> e.getStatus() != ContentStatus.ARCHIVED).count();
    }

    private boolean hasAudio(Lesson l) {
        return mediaRepo.findAllById(l.getMediaIds()).stream().anyMatch(m -> m.getType() == MediaAsset.Type.AUDIO);
    }

    public List<ReadinessChecklist.Item> readiness(Lesson l) {
        return ReadinessChecklist.evaluate(l, practiceCount(l.getId()), hasAudio(l));
    }

    AdminLessonDto toDto(Lesson l) {
        Course c = courses.findById(l.getCourseId()).orElseThrow();
        LearningPath p = paths.findById(c.getPathId()).orElseThrow();
        String levelName = levels.findById(p.getLevelId()).map(x -> x.getName()).orElse(null);
        List<AdminSectionDto> sections = l.getSections().stream()
                .sorted(Comparator.comparingInt(LessonSection::getOrderIndex))
                .map(s -> new AdminSectionDto(s.getId(), s.getType(), s.getTitle(), s.getBody(), s.getData(),
                        s.getMediaId(), s.getOrderIndex(), media.urlFor(s.getMediaId()))).toList();
        return new AdminLessonDto(l.getId(), l.getCourseId(), l.getTitle(), l.getSubtitle(), l.getSummary(), l.getSkill(),
                l.getOrderIndex(), l.getEstimatedMinutes(), new ArrayList<>(l.getPrerequisiteIds()), sections,
                new ArrayList<>(l.getVocabularyIds()), new ArrayList<>(l.getGrammarTopicIds()),
                new ArrayList<>(l.getMediaIds()), linkedVocabulary(l), l.getStatus(), c.getCode(), c.getTitle(), p.getTitle(), levelName,
                l.getCreatedAt(), l.getUpdatedAt(),
                mediaRepo.findAllById(l.getMediaIds()).stream().map(media::toDto).toList(),
                (int) practiceCount(l.getId()), readiness(l));
    }

    private List<dev.reanhamkke.vocabulary.VocabularyDto> linkedVocabulary(Lesson l) {
        Map<Long, Vocabulary> byId = new HashMap<>();
        vocabRepo.findAllById(l.getVocabularyIds()).forEach(v -> byId.put(v.getId(), v));
        return l.getVocabularyIds().stream().filter(byId::containsKey).distinct()
                .map(id -> vocabulary.toDto(byId.get(id), false)).toList();
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminLessonSummaryDto> list(Long courseId, ContentStatus status, String q, int page, int size) {
        Specification<Lesson> spec = (root, query, cb) -> {
            List<Predicate> ps = new ArrayList<>();
            if (courseId != null) ps.add(cb.equal(root.get("courseId"), courseId));
            if (status != null) ps.add(cb.equal(root.get("status"), status));
            if (q != null && !q.isBlank()) ps.add(cb.like(cb.lower(root.get("title")), "%" + q.trim().toLowerCase() + "%"));
            return cb.and(ps.toArray(Predicate[]::new));
        };
        Page<Lesson> p = lessons.findAll(spec, PageRequest.of(page, size,
                Sort.by("courseId").ascending().and(Sort.by("orderIndex").ascending()).and(Sort.by("id"))));
        Map<Long, Course> courseCache = new HashMap<>();
        return PageResponse.of(p, l -> {
            Course c = courseCache.computeIfAbsent(l.getCourseId(), id -> courses.findById(id).orElseThrow());
            return new AdminLessonSummaryDto(l.getId(), l.getTitle(), c.getId(), c.getCode(), c.getTitle(),
                    l.getOrderIndex(), l.getSkill(), l.getStatus(), l.getUpdatedAt(), l.getSections().size(),
                    (int) practiceCount(l.getId()));
        });
    }

    @Transactional(readOnly = true)
    public AdminLessonDto get(Long id) {
        return toDto(require(id));
    }

    public AdminLessonDto create(LessonUpsert req) {
        Lesson l = new Lesson();
        l.setStatus(ContentStatus.DRAFT);
        if (req.orderIndex() == null) {
            l.setOrderIndex(lessons.findByCourseIdOrderByOrderIndexAscIdAsc(req.courseId()).size());
        }
        apply(l, req);
        l = lessons.save(l);
        validatePrerequisites(l);
        return toDto(l);
    }

    public AdminLessonDto update(Long id, LessonUpsert req) {
        Lesson l = require(id);
        apply(l, req);
        l.touch();
        validatePrerequisites(l);
        lessons.flush();
        return toDto(l);
    }

    private void apply(Lesson l, LessonUpsert req) {
        courses.findById(req.courseId()).orElseThrow(() -> ApiException.notFound("Course"));
        l.setCourseId(req.courseId());
        l.setTitle(req.title().trim());
        l.setSubtitle(req.subtitle());
        l.setSummary(req.summary());
        l.setSkill(req.skill());
        if (req.orderIndex() != null) l.setOrderIndex(req.orderIndex());
        l.setEstimatedMinutes(req.estimatedMinutes());

        Set<Long> prereqs = new LinkedHashSet<>(Optional.ofNullable(req.prerequisiteLessonIds()).orElse(List.of()));
        if (l.getId() != null && prereqs.contains(l.getId())) throw ApiException.badRequest("A lesson cannot be its own prerequisite");
        if (!prereqs.isEmpty() && lessons.findAllById(prereqs).size() != prereqs.size()) throw ApiException.notFound("Prerequisite lesson");
        l.getPrerequisiteIds().clear();
        l.getPrerequisiteIds().addAll(prereqs);

        List<Long> vocab = Optional.ofNullable(req.vocabularyIds()).orElse(List.of()).stream().distinct().toList();
        if (!vocab.isEmpty() && vocabRepo.findAllById(vocab).size() != vocab.size()) throw ApiException.notFound("Word");
        l.getVocabularyIds().clear();
        l.getVocabularyIds().addAll(vocab);
        l.getGrammarTopicIds().clear();
        l.getGrammarTopicIds().addAll(Optional.ofNullable(req.grammarTopicIds()).orElse(List.of()));
        List<Long> mediaIds = Optional.ofNullable(req.mediaIds()).orElse(List.of()).stream().distinct().toList();
        if (!mediaIds.isEmpty() && mediaRepo.findAllById(mediaIds).size() != mediaIds.size()) throw ApiException.notFound("Media");
        l.getMediaIds().clear();
        l.getMediaIds().addAll(mediaIds);

        List<SectionUpsert> incoming = Optional.ofNullable(req.sections()).orElse(List.of());
        Map<Long, LessonSection> existing = new HashMap<>();
        l.getSections().forEach(s -> existing.put(s.getId(), s));
        Set<Long> keep = new HashSet<>();
        List<LessonSection> ordered = new ArrayList<>();
        for (int i = 0; i < incoming.size(); i++) {
            SectionUpsert su = incoming.get(i);
            LessonSection s;
            if (su.id() != null && existing.containsKey(su.id())) {
                s = existing.get(su.id());
                keep.add(su.id());
            } else {
                s = new LessonSection();
                l.addSection(s);
            }
            s.setType(su.type());
            s.setTitle(su.title().trim());
            s.setBody(su.body());
            s.setData(su.data());
            s.setMediaId(su.mediaId());
            s.setOrderIndex(i);
            s.touch();
            ordered.add(s);
        }
        l.getSections().removeIf(s -> s.getId() != null && !keep.contains(s.getId()) && !ordered.contains(s));
    }

    /** Rejects prerequisite cycles (A requires B requires A). */
    private void validatePrerequisites(Lesson l) {
        Deque<Long> stack = new ArrayDeque<>(l.getPrerequisiteIds());
        Set<Long> seen = new HashSet<>();
        while (!stack.isEmpty()) {
            Long id = stack.pop();
            if (id.equals(l.getId())) throw ApiException.badRequest("Prerequisites would create a cycle");
            if (!seen.add(id)) continue;
            stack.addAll(jdbc.queryForList(
                    "SELECT prerequisite_lesson_id FROM lesson_prerequisites WHERE lesson_id = ?", Long.class, id));
        }
    }

    public AdminLessonDto publish(Long id) {
        Lesson l = require(id);
        List<ReadinessChecklist.Item> items = readiness(l);
        if (!ReadinessChecklist.ready(items)) {
            throw new ApiException(HttpStatus.UNPROCESSABLE_ENTITY, "NOT_READY",
                    "This lesson is not ready to publish. Complete the required checklist items.",
                    items.stream().filter(i -> i.required() && !i.ok())
                            .map(i -> new ApiError.FieldErrorDto(i.key(), i.label())).toList());
        }
        l.setStatus(ContentStatus.PUBLISHED);
        l.touch();
        return toDto(l);
    }

    public AdminLessonDto setStatus(Long id, ContentStatus status) {
        Lesson l = require(id);
        l.setStatus(status);
        l.touch();
        return toDto(l);
    }
}
