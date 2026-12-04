package dev.reanhamkke.progress;

import dev.reanhamkke.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/users/me")
public class ProgressController {
    private final ProgressService service;
    private final LearningTimeService learningTime;

    public ProgressController(ProgressService service, LearningTimeService learningTime) {
        this.service = service;
        this.learningTime = learningTime;
    }

    public record LearningTimeRequest(@NotNull @Min(1) @Max(240) Integer minutes, Long lessonId) {}

    @GetMapping("/dashboard")
    public ProgressDtos.DashboardDto dashboard() {
        return service.dashboard(CurrentUser.id());
    }

    @GetMapping("/progress")
    public ProgressDtos.ProgressDto progress() {
        return service.progress(CurrentUser.id());
    }

    @PostMapping("/learning-time")
    public ResponseEntity<Void> learningTime(@Valid @RequestBody LearningTimeRequest req) {
        learningTime.addMinutes(CurrentUser.id(), req.minutes(), req.lessonId());
        return ResponseEntity.noContent().build();
    }
}
