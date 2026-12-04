package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.*;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/** Admin CRUD for languages, levels, learning paths and courses. */
@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminContentService {
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LearningPathRepository paths;
    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final GrammarTopicRepository grammar;

    public AdminContentService(LanguageRepository languages, LearningLevelRepository levels,
                               LearningPathRepository paths, CourseRepository courses, LessonRepository lessons,
                               GrammarTopicRepository grammar) {
        this.grammar = grammar;
        this.languages = languages;
        this.levels = levels;
        this.paths = paths;
        this.courses = courses;
        this.lessons = lessons;
    }

    // ---- languages ----
    private AdminLanguageDto dto(Language l) {
        return new AdminLanguageDto(l.getId(), l.getCode(), l.getName(), l.getNativeName(), l.isActive(), l.getOrderIndex());
    }

    @Transactional(readOnly = true)
    public List<AdminLanguageDto> listLanguages() {
        return languages.findAllByOrderByOrderIndexAscIdAsc().stream().map(this::dto).toList();
    }

    public AdminLanguageDto createLanguage(LanguageUpsert req) {
        if (languages.findByCode(req.code().trim()).isPresent()) throw ApiException.conflict("Language code already exists");
        Language l = new Language();
        apply(l, req);
        return dto(languages.save(l));
    }

    public AdminLanguageDto updateLanguage(Long id, LanguageUpsert req) {
        Language l = languages.findById(id).orElseThrow(() -> ApiException.notFound("Language"));
        languages.findByCode(req.code().trim()).filter(o -> !o.getId().equals(id))
                .ifPresent(o -> { throw ApiException.conflict("Language code already exists"); });
        apply(l, req);
        l.touch();
        return dto(l);
    }

    private void apply(Language l, LanguageUpsert req) {
        l.setCode(req.code().trim());
        l.setName(req.name().trim());
        l.setNativeName(req.nativeName().trim());
        l.setActive(req.active() == null || req.active());
        if (req.orderIndex() != null) l.setOrderIndex(req.orderIndex());
    }

    // ---- levels ----
    private AdminLevelDto dto(LearningLevel l) {
        return new AdminLevelDto(l.getId(), l.getLanguageId(), l.getCode(), l.getName(), l.getOrderIndex());
    }

    @Transactional(readOnly = true)
    public List<AdminLevelDto> listLevels() {
        return levels.findAllByOrderByLanguageIdAscOrderIndexAsc().stream().map(this::dto).toList();
    }

    public AdminLevelDto createLevel(LevelUpsert req) {
        languages.findById(req.languageId()).orElseThrow(() -> ApiException.notFound("Language"));
        if (levels.findByLanguageIdAndCode(req.languageId(), req.code().trim()).isPresent()) {
            throw ApiException.conflict("Level code already exists for this language");
        }
        LearningLevel l = new LearningLevel();
        apply(l, req);
        return dto(levels.save(l));
    }

    public AdminLevelDto updateLevel(Long id, LevelUpsert req) {
        LearningLevel l = levels.findById(id).orElseThrow(() -> ApiException.notFound("Level"));
        apply(l, req);
        l.touch();
        return dto(l);
    }

    private void apply(LearningLevel l, LevelUpsert req) {
        l.setLanguageId(req.languageId());
        l.setCode(req.code().trim().toUpperCase());
        l.setName(req.name().trim());
        l.setOrderIndex(req.orderIndex());
    }

    // ---- grammar topics ----
    private static AdminGrammarTopicDto dto(GrammarTopic g) {
        return new AdminGrammarTopicDto(g.getId(), g.getLanguageId(), g.getTitle(), g.getPattern(), g.getSummary(),
                g.getStatus());
    }

    @Transactional(readOnly = true)
    public List<AdminGrammarTopicDto> listGrammarTopics(Long languageId) {
        return grammar.findAll(org.springframework.data.domain.Sort.by("languageId", "title")).stream()
                .filter(g -> languageId == null || g.getLanguageId().equals(languageId))
                .map(AdminContentService::dto).toList();
    }

    public AdminGrammarTopicDto createGrammarTopic(GrammarTopicUpsert req) {
        GrammarTopic g = new GrammarTopic();
        apply(g, req);
        return dto(grammar.save(g));
    }

    public AdminGrammarTopicDto updateGrammarTopic(Long id, GrammarTopicUpsert req) {
        GrammarTopic g = grammar.findById(id).orElseThrow(() -> ApiException.notFound("Grammar topic"));
        apply(g, req);
        g.touch();
        return dto(g);
    }

    private void apply(GrammarTopic g, GrammarTopicUpsert req) {
        languages.findById(req.languageId()).orElseThrow(() -> ApiException.notFound("Language"));
        grammar.findByLanguageIdAndTitle(req.languageId(), req.title().trim()).filter(o -> !o.getId().equals(g.getId()))
                .ifPresent(o -> { throw ApiException.conflict("A grammar topic with this title already exists"); });
        g.setLanguageId(req.languageId());
        g.setTitle(req.title().trim());
        g.setPattern(req.pattern());
        g.setSummary(req.summary());
        g.setStatus(req.status() == null ? ContentStatus.PUBLISHED : req.status());
    }

    // ---- paths ----
    private AdminPathDto dto(LearningPath p) {
        String code = languages.findById(p.getLanguageId()).map(Language::getCode).orElse(null);
        String level = levels.findById(p.getLevelId()).map(LearningLevel::getName).orElse(null);
        return new AdminPathDto(p.getId(), p.getLanguageId(), p.getLevelId(), code, level, p.getTitle(),
                p.getDescription(), p.getObjectives(), p.getOrderIndex(), p.getStatus(),
                courses.findByPathIdOrderByOrderIndexAscIdAsc(p.getId()).size(), p.getCreatedAt(), p.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public List<AdminPathDto> listPaths() {
        return paths.findAllByOrderByLanguageIdAscOrderIndexAscIdAsc().stream().map(this::dto).toList();
    }

    @Transactional(readOnly = true)
    public AdminPathDto getPath(Long id) {
        return dto(requirePath(id));
    }

    private LearningPath requirePath(Long id) {
        return paths.findById(id).orElseThrow(() -> ApiException.notFound("Learning path"));
    }

    public AdminPathDto createPath(PathUpsert req) {
        LearningPath p = new LearningPath();
        apply(p, req);
        if (req.orderIndex() == null) p.setOrderIndex(paths.findByLanguageIdOrderByOrderIndexAscIdAsc(req.languageId()).size());
        if (req.status() == null) p.setStatus(ContentStatus.DRAFT);
        return dto(paths.save(p));
    }

    public AdminPathDto updatePath(Long id, PathUpsert req) {
        LearningPath p = requirePath(id);
        apply(p, req);
        p.touch();
        return dto(p);
    }

    private void apply(LearningPath p, PathUpsert req) {
        languages.findById(req.languageId()).orElseThrow(() -> ApiException.notFound("Language"));
        LearningLevel lvl = levels.findById(req.levelId()).orElseThrow(() -> ApiException.notFound("Level"));
        if (!lvl.getLanguageId().equals(req.languageId())) throw ApiException.badRequest("Level belongs to another language");
        p.setLanguageId(req.languageId());
        p.setLevelId(req.levelId());
        p.setTitle(req.title().trim());
        p.setDescription(req.description());
        p.setObjectives(req.objectives());
        if (req.orderIndex() != null) p.setOrderIndex(req.orderIndex());
        if (req.status() != null) p.setStatus(req.status());
    }

    public AdminPathDto setPathStatus(Long id, ContentStatus status) {
        LearningPath p = requirePath(id);
        p.setStatus(status);
        p.touch();
        return dto(p);
    }

    // ---- courses ----
    private AdminCourseDto dto(Course c) {
        String pathTitle = paths.findById(c.getPathId()).map(LearningPath::getTitle).orElse(null);
        return new AdminCourseDto(c.getId(), c.getPathId(), pathTitle, c.getCode(), c.getTitle(), c.getDescription(),
                c.getOrderIndex(), c.getEstimatedMinutes(), c.getStatus(),
                lessons.findByCourseIdOrderByOrderIndexAscIdAsc(c.getId()).size(), c.getCreatedAt(), c.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public List<AdminCourseDto> listCourses(Long pathId) {
        List<Course> list = pathId == null ? courses.findAllByOrderByPathIdAscOrderIndexAscIdAsc()
                : courses.findByPathIdOrderByOrderIndexAscIdAsc(pathId);
        return list.stream().map(this::dto).toList();
    }

    private Course requireCourse(Long id) {
        return courses.findById(id).orElseThrow(() -> ApiException.notFound("Course"));
    }

    @Transactional(readOnly = true)
    public AdminCourseDto getCourse(Long id) {
        return dto(requireCourse(id));
    }

    public AdminCourseDto createCourse(CourseUpsert req) {
        Course c = new Course();
        apply(c, req);
        if (req.orderIndex() == null) c.setOrderIndex(courses.findByPathIdOrderByOrderIndexAscIdAsc(req.pathId()).size());
        if (req.status() == null) c.setStatus(ContentStatus.DRAFT);
        return dto(courses.save(c));
    }

    public AdminCourseDto updateCourse(Long id, CourseUpsert req) {
        Course c = requireCourse(id);
        apply(c, req);
        c.touch();
        return dto(c);
    }

    private void apply(Course c, CourseUpsert req) {
        requirePath(req.pathId());
        c.setPathId(req.pathId());
        c.setCode(req.code().trim());
        c.setTitle(req.title().trim());
        c.setDescription(req.description());
        if (req.orderIndex() != null) c.setOrderIndex(req.orderIndex());
        if (req.estimatedMinutes() != null) c.setEstimatedMinutes(req.estimatedMinutes());
        if (req.status() != null) c.setStatus(req.status());
    }

    public AdminCourseDto setCourseStatus(Long id, ContentStatus status) {
        Course c = requireCourse(id);
        c.setStatus(status);
        c.touch();
        return dto(c);
    }

    public void reorderLessons(Long courseId, List<Long> lessonIds) {
        requireCourse(courseId);
        List<Lesson> list = lessons.findByCourseIdOrderByOrderIndexAscIdAsc(courseId);
        if (lessonIds.size() != list.size() || !list.stream().map(Lesson::getId).allMatch(lessonIds::contains)) {
            throw ApiException.badRequest("lessonIds must contain every lesson of the course exactly once");
        }
        for (Lesson l : list) {
            l.setOrderIndex(lessonIds.indexOf(l.getId()));
            l.touch();
        }
    }
}
