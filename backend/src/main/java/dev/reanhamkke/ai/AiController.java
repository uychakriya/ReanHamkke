package dev.reanhamkke.ai;

import dev.reanhamkke.ai.AiDtos.*;
import dev.reanhamkke.auth.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/ai")
public class AiController {
    private final AiTutorService service;

    public AiController(AiTutorService service) {
        this.service = service;
    }

    @PostMapping("/tutor/messages")
    public TutorResponse ask(@Valid @RequestBody TutorRequest req) {
        return service.ask(CurrentUser.id(), req);
    }

    @GetMapping("/conversations")
    public List<ConversationSummaryDto> conversations() {
        return service.conversations(CurrentUser.id());
    }

    @GetMapping("/conversations/{id}")
    public ConversationDto conversation(@PathVariable Long id) {
        return service.conversation(CurrentUser.id(), id);
    }

    @GetMapping("/status")
    public AiStatusDto status() {
        return service.status();
    }
}
