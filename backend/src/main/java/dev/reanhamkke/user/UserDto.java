package dev.reanhamkke.user;

import java.time.Instant;
import java.util.List;

public record UserDto(Long id, String email, String displayName, List<String> roles, boolean active,
                      String currentLanguageCode, String currentLevelCode, int dailyGoalMinutes,
                      boolean notificationsEnabled, boolean emailNotificationsEnabled, String avatarUrl,
                      Instant createdAt) {}
