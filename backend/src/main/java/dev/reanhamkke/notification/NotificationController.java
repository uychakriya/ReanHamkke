package dev.reanhamkke.notification;

import dev.reanhamkke.auth.CurrentUser;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.user.UserRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1")
public class NotificationController {
    private final ReminderService reminders;
    private final EmailSender email;
    private final UnsubscribeTokens tokens;
    private final UserRepository users;
    private final String cron;
    private final String zone;

    public NotificationController(ReminderService reminders, EmailSender email, UnsubscribeTokens tokens,
                                  UserRepository users,
                                  @Value("${app.reminders.cron:0 0 19 * * *}") String cron,
                                  @Value("${app.reminders.zone:Asia/Phnom_Penh}") String zone) {
        this.reminders = reminders;
        this.email = email;
        this.tokens = tokens;
        this.users = users;
        this.cron = cron;
        this.zone = zone;
    }

    public record UnsubscribeRequest(@NotBlank @Size(max = 200) String token) {}
    public record EmailStatus(boolean configured, String from, String schedule, String zone) {}

    /** One-click unsubscribe from the link in reminder emails (no login needed). */
    @PostMapping("/notifications/unsubscribe")
    @Transactional
    public ResponseEntity<Void> unsubscribe(@Valid @RequestBody UnsubscribeRequest req) {
        Long id = tokens.verify(req.token()).orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST,
                "INVALID_UNSUBSCRIBE_TOKEN", "This unsubscribe link isn't valid."));
        users.findById(id).ifPresent(u -> {
            u.getProfile().setEmailNotificationsEnabled(false);
            u.getProfile().touch();
        });
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/admin/notifications/email-status")
    @PreAuthorize("hasRole('ADMIN')")
    public EmailStatus status() {
        return new EmailStatus(email.isConfigured(), email.from(), cron, zone);
    }

    @PostMapping("/admin/notifications/test-email")
    @PreAuthorize("hasRole('ADMIN')")
    public Map<String, String> testEmail() {
        var admin = users.findById(CurrentUser.id()).orElseThrow(() -> ApiException.notFound("User"));
        return Map.of("sentTo", reminders.sendTest(admin));
    }

    @PostMapping("/admin/notifications/send-reminders")
    @PreAuthorize("hasRole('ADMIN')")
    public ReminderService.RunResult sendNow(@RequestParam(required = false) Long userId) {
        return userId == null ? reminders.runNow() : reminders.runFor(userId);
    }
}
