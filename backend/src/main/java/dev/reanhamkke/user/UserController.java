package dev.reanhamkke.user;

import dev.reanhamkke.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.*;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1/users/me")
public class UserController {
    private final UserService service;

    public UserController(UserService service) {
        this.service = service;
    }

    public record UpdateMeRequest(@NotBlank @Size(max = 100) String displayName,
                                  @NotNull @Min(5) @Max(120) Integer dailyGoalMinutes,
                                  @NotNull Boolean notificationsEnabled,
                                  Boolean emailNotificationsEnabled) {}

    public record ChangePasswordRequest(@NotBlank String currentPassword,
                                        @NotBlank @Size(min = 8, max = 100) String newPassword) {}

    public record CurrentLanguageRequest(@NotBlank String languageCode, @NotBlank String levelCode) {}

    @GetMapping
    public UserDto me() {
        return service.me(CurrentUser.id());
    }

    @PutMapping
    public UserDto update(@Valid @RequestBody UpdateMeRequest req) {
        return service.update(CurrentUser.id(), new UserService.UpdateProfile(req.displayName(),
                req.dailyGoalMinutes(), req.notificationsEnabled(), req.emailNotificationsEnabled()));
    }

    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody ChangePasswordRequest req) {
        service.changePassword(CurrentUser.id(), req.currentPassword(), req.newPassword());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/languages")
    public List<UserService.UserLanguageDto> languages() {
        return service.myLanguages(CurrentUser.id());
    }

    @PutMapping("/languages/current")
    public UserDto setCurrent(@Valid @RequestBody CurrentLanguageRequest req) {
        return service.setCurrentLanguage(CurrentUser.id(), req.languageCode(), req.levelCode());
    }
}
