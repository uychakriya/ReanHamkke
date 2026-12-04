package dev.reanhamkke.vocabulary;

import dev.reanhamkke.auth.CurrentUser;
import dev.reanhamkke.common.PageResponse;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class VocabularyController {
    private final VocabularyService service;

    public VocabularyController(VocabularyService service) {
        this.service = service;
    }

    public record ReviewRequest(@NotNull Long wordId, @NotNull ReviewScheduler.Rating rating) {}

    @GetMapping("/vocabulary")
    public PageResponse<VocabularyDto> search(@RequestParam(required = false) String q,
                                              @RequestParam(required = false) Long lessonId,
                                              @RequestParam(required = false) Integer page,
                                              @RequestParam(required = false) Integer size) {
        return service.search(CurrentUser.id(), q, lessonId, PageResponse.clampPage(page), PageResponse.clampSize(size));
    }

    @PostMapping("/vocabulary/{wordId}/save")
    @ResponseStatus(HttpStatus.CREATED)
    public SavedWordDto save(@PathVariable Long wordId) {
        return service.save(CurrentUser.id(), wordId);
    }

    @DeleteMapping("/vocabulary/{wordId}/save")
    public ResponseEntity<Void> unsave(@PathVariable Long wordId) {
        service.unsave(CurrentUser.id(), wordId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/users/me/vocabulary")
    public List<SavedWordDto> mine() {
        return service.mySaved(CurrentUser.id());
    }

    @GetMapping("/users/me/vocabulary/review")
    public VocabularyService.ReviewQueueDto queue() {
        return service.queue(CurrentUser.id());
    }

    @PostMapping("/vocabulary/reviews")
    public SavedWordDto review(@Valid @RequestBody ReviewRequest req) {
        return service.review(CurrentUser.id(), req.wordId(), req.rating());
    }
}
