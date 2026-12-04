package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.PageResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

/** Curriculum authoring. All routes are under /api/v1/admin and require ROLE_ADMIN (URL rule + @PreAuthorize). */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminContentController {
    private final AdminContentService content;
    private final AdminLessonService lessons;
    private final AdminPracticeService practice;
    private final AdminVocabularyService vocabulary;

    public AdminContentController(AdminContentService content, AdminLessonService lessons,
                                  AdminPracticeService practice, AdminVocabularyService vocabulary) {
        this.content = content;
        this.lessons = lessons;
        this.practice = practice;
        this.vocabulary = vocabulary;
    }

    static ContentStatus statusFor(String action) {
        return switch (action) {
            case "publish" -> ContentStatus.PUBLISHED;
            case "archive" -> ContentStatus.ARCHIVED;
            case "draft" -> ContentStatus.DRAFT;
            default -> throw ApiException.notFound("Action");
        };
    }

    // ---- languages & levels ----
    @GetMapping("/languages")
    public List<AdminLanguageDto> languages() { return content.listLanguages(); }

    @PostMapping("/languages")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminLanguageDto createLanguage(@Valid @RequestBody LanguageUpsert req) { return content.createLanguage(req); }

    @PutMapping("/languages/{id}")
    public AdminLanguageDto updateLanguage(@PathVariable Long id, @Valid @RequestBody LanguageUpsert req) {
        return content.updateLanguage(id, req);
    }

    @GetMapping("/levels")
    public List<AdminLevelDto> levels() { return content.listLevels(); }

    @PostMapping("/levels")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminLevelDto createLevel(@Valid @RequestBody LevelUpsert req) { return content.createLevel(req); }

    @PutMapping("/levels/{id}")
    public AdminLevelDto updateLevel(@PathVariable Long id, @Valid @RequestBody LevelUpsert req) {
        return content.updateLevel(id, req);
    }

    // ---- grammar topics ----
    @GetMapping("/grammar-topics")
    public List<AdminGrammarTopicDto> grammarTopics(@RequestParam(required = false) Long languageId) {
        return content.listGrammarTopics(languageId);
    }

    @PostMapping("/grammar-topics")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminGrammarTopicDto createGrammarTopic(@Valid @RequestBody GrammarTopicUpsert req) {
        return content.createGrammarTopic(req);
    }

    @PutMapping("/grammar-topics/{id}")
    public AdminGrammarTopicDto updateGrammarTopic(@PathVariable Long id, @Valid @RequestBody GrammarTopicUpsert req) {
        return content.updateGrammarTopic(id, req);
    }

    // ---- learning paths ----
    @GetMapping("/learning-paths")
    public List<AdminPathDto> paths() { return content.listPaths(); }

    @PostMapping("/learning-paths")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminPathDto createPath(@Valid @RequestBody PathUpsert req) { return content.createPath(req); }

    @GetMapping("/learning-paths/{id}")
    public AdminPathDto path(@PathVariable Long id) { return content.getPath(id); }

    @PutMapping("/learning-paths/{id}")
    public AdminPathDto updatePath(@PathVariable Long id, @Valid @RequestBody PathUpsert req) {
        return content.updatePath(id, req);
    }

    @PostMapping("/learning-paths/{id}/{action:publish|archive|draft}")
    public AdminPathDto pathStatus(@PathVariable Long id, @PathVariable String action) {
        return content.setPathStatus(id, statusFor(action));
    }

    // ---- courses ----
    @GetMapping("/courses")
    public List<AdminCourseDto> courses(@RequestParam(required = false) Long pathId) { return content.listCourses(pathId); }

    @PostMapping("/courses")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminCourseDto createCourse(@Valid @RequestBody CourseUpsert req) { return content.createCourse(req); }

    @GetMapping("/courses/{id}")
    public AdminCourseDto course(@PathVariable Long id) { return content.getCourse(id); }

    @PutMapping("/courses/{id}")
    public AdminCourseDto updateCourse(@PathVariable Long id, @Valid @RequestBody CourseUpsert req) {
        return content.updateCourse(id, req);
    }

    @PostMapping("/courses/{id}/{action:publish|archive|draft}")
    public AdminCourseDto courseStatus(@PathVariable Long id, @PathVariable String action) {
        return content.setCourseStatus(id, statusFor(action));
    }

    @PutMapping("/courses/{courseId}/lessons/order")
    public ResponseEntity<Void> reorder(@PathVariable Long courseId, @Valid @RequestBody ReorderRequest req) {
        content.reorderLessons(courseId, req.lessonIds());
        return ResponseEntity.noContent().build();
    }

    // ---- lessons ----
    @GetMapping("/lessons")
    public PageResponse<AdminLessonSummaryDto> lessons(@RequestParam(required = false) Long courseId,
                                                       @RequestParam(required = false) ContentStatus status,
                                                       @RequestParam(required = false) String q,
                                                       @RequestParam(required = false) Integer page,
                                                       @RequestParam(required = false) Integer size) {
        return lessons.list(courseId, status, q, PageResponse.clampPage(page), PageResponse.clampSize(size));
    }

    @PostMapping("/lessons")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminLessonDto createLesson(@Valid @RequestBody LessonUpsert req) { return lessons.create(req); }

    @GetMapping("/lessons/{id}")
    public AdminLessonDto lesson(@PathVariable Long id) { return lessons.get(id); }

    @PutMapping("/lessons/{id}")
    public AdminLessonDto updateLesson(@PathVariable Long id, @Valid @RequestBody LessonUpsert req) {
        return lessons.update(id, req);
    }

    @PostMapping("/lessons/{id}/publish")
    public AdminLessonDto publishLesson(@PathVariable Long id) { return lessons.publish(id); }

    @PostMapping("/lessons/{id}/{action:archive|draft}")
    public AdminLessonDto lessonStatus(@PathVariable Long id, @PathVariable String action) {
        return lessons.setStatus(id, statusFor(action));
    }

    // ---- exercises ----
    @GetMapping("/lessons/{lessonId}/exercises")
    public List<AdminQuestionDto> exercises(@PathVariable Long lessonId) { return practice.lessonExercises(lessonId); }

    @PostMapping("/lessons/{lessonId}/exercises")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminQuestionDto createExercise(@PathVariable Long lessonId, @Valid @RequestBody QuestionUpsert req) {
        return practice.createExercise(lessonId, req);
    }

    @PutMapping("/exercises/{id}")
    public AdminQuestionDto updateExercise(@PathVariable Long id, @Valid @RequestBody QuestionUpsert req) {
        return practice.updateExercise(id, req);
    }

    @DeleteMapping("/exercises/{id}")
    public ResponseEntity<Void> deleteExercise(@PathVariable Long id) {
        practice.deleteExercise(id);
        return ResponseEntity.noContent().build();
    }

    // ---- quizzes ----
    @GetMapping("/quizzes")
    public List<AdminQuizDto> quizzes(@RequestParam(required = false) Long courseId) { return practice.listQuizzes(courseId); }

    @PostMapping("/quizzes")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminQuizDto createQuiz(@Valid @RequestBody QuizUpsert req) { return practice.createQuiz(req); }

    @GetMapping("/quizzes/{id}")
    public AdminQuizDto quiz(@PathVariable Long id) { return practice.getQuiz(id); }

    @PutMapping("/quizzes/{id}")
    public AdminQuizDto updateQuiz(@PathVariable Long id, @Valid @RequestBody QuizUpsert req) {
        return practice.updateQuiz(id, req);
    }

    // ---- vocabulary ----
    @GetMapping("/vocabulary")
    public PageResponse<AdminVocabularyDto> vocabulary(@RequestParam(required = false) String q,
                                                       @RequestParam(required = false) Long lessonId,
                                                       @RequestParam(required = false) ContentStatus status,
                                                       @RequestParam(required = false) Integer page,
                                                       @RequestParam(required = false) Integer size) {
        return vocabulary.list(q, lessonId, status, PageResponse.clampPage(page), PageResponse.clampSize(size));
    }

    @PostMapping("/vocabulary")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminVocabularyDto createWord(@Valid @RequestBody VocabularyUpsert req) { return vocabulary.create(req); }

    @GetMapping("/vocabulary/{id}")
    public AdminVocabularyDto word(@PathVariable Long id) { return vocabulary.get(id); }

    @PutMapping("/vocabulary/{id}")
    public AdminVocabularyDto updateWord(@PathVariable Long id, @Valid @RequestBody VocabularyUpsert req) {
        return vocabulary.update(id, req);
    }

    @DeleteMapping("/vocabulary/{id}")
    public ResponseEntity<Void> deleteWord(@PathVariable Long id) {
        vocabulary.delete(id);
        return ResponseEntity.noContent().build();
    }
}
