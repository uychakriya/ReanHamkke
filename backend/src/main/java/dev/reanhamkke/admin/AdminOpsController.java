package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.auth.CurrentUser;
import dev.reanhamkke.common.PageResponse;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;

/** Admin dashboard, user management and AI configuration. */
@RestController
@RequestMapping("/api/v1/admin")
public class AdminOpsController {
    private final AdminDashboardService dashboard;
    private final AdminUserService users;
    private final AdminAiService ai;

    public AdminOpsController(AdminDashboardService dashboard, AdminUserService users, AdminAiService ai) {
        this.dashboard = dashboard;
        this.users = users;
        this.ai = ai;
    }

    @GetMapping("/dashboard")
    public AdminDashboardDto dashboard() { return dashboard.dashboard(); }

    @GetMapping("/users")
    public PageResponse<AdminUserDto> users(@RequestParam(required = false) String q,
                                            @RequestParam(required = false) String role,
                                            @RequestParam(required = false) Boolean active,
                                            @RequestParam(required = false) Integer page,
                                            @RequestParam(required = false) Integer size) {
        return users.list(q, role, active, PageResponse.clampPage(page), PageResponse.clampSize(size));
    }

    @GetMapping("/users/{id}")
    public AdminUserDto user(@PathVariable Long id) { return users.get(id); }

    @PatchMapping("/users/{id}/active")
    public AdminUserDto setActive(@PathVariable Long id, @Valid @RequestBody ActiveRequest req) {
        return users.setActive(CurrentUser.id(), id, req.active());
    }

    @PutMapping("/users/{id}/roles")
    public AdminUserDto setRoles(@PathVariable Long id, @Valid @RequestBody RolesRequest req) {
        return users.setRoles(CurrentUser.id(), id, req.roles());
    }

    @GetMapping("/ai-settings")
    public AiSettingsDto aiSettings() { return ai.get(); }

    @PutMapping("/ai-settings")
    public AiSettingsDto updateAiSettings(@Valid @RequestBody AiSettingsDto req) { return ai.update(req); }

    @GetMapping("/ai-usage")
    public AiUsageDto aiUsage() { return ai.usage(); }
}
