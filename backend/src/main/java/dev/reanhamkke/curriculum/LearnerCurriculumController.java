package dev.reanhamkke.curriculum;

import dev.reanhamkke.auth.CurrentUser;
import dev.reanhamkke.curriculum.CurriculumDtos.*;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.http.ResponseEntity;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
@Validated
public class LearnerCurriculumController {
    private final LearnerCurriculumService service;

    public LearnerCurriculumController(LearnerCurriculumService service) {
        this.service = service;
    }

    public record CompleteRequest(@Min(0) @Max(240) Integer minutesSpent) {}

    @GetMapping("/learning-paths")
    public List<LearningPathDto> paths(@RequestParam(defaultValue = "ko") String language) {
        return service.learningPaths(CurrentUser.id(), language);
    }

    @GetMapping("/courses/{courseId}")
    public CourseDetailDto course(@PathVariable Long courseId) {
        return service.course(CurrentUser.id(), courseId);
    }

    @GetMapping("/lessons/{lessonId}")
    public LessonDetailDto lesson(@PathVariable Long lessonId) {
        return service.lesson(CurrentUser.id(), lessonId);
    }

    @PostMapping("/lessons/{lessonId}/start")
    public ResponseEntity<Void> start(@PathVariable Long lessonId) {
        service.start(CurrentUser.id(), lessonId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/lessons/{lessonId}/complete")
    public CompleteResultDto complete(@PathVariable Long lessonId,
                                      @jakarta.validation.Valid @RequestBody(required = false) CompleteRequest req) {
        return service.complete(CurrentUser.id(), lessonId, req == null ? null : req.minutesSpent());
    }
}
