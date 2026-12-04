package dev.reanhamkke.user;

import dev.reanhamkke.language.LanguageRepository;
import dev.reanhamkke.language.LearningLevelRepository;
import org.springframework.stereotype.Component;

import java.util.ArrayList;

@Component
public class UserMapper {
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final dev.reanhamkke.media.StorageService storage;

    public UserMapper(LanguageRepository languages, LearningLevelRepository levels,
                      dev.reanhamkke.media.StorageService storage) {
        this.languages = languages;
        this.levels = levels;
        this.storage = storage;
    }

    public UserDto toDto(User u) {
        UserProfile p = u.getProfile();
        String langCode = p.getCurrentLanguageId() == null ? null
                : languages.findById(p.getCurrentLanguageId()).map(l -> l.getCode()).orElse(null);
        String levelCode = p.getCurrentLevelId() == null ? null
                : levels.findById(p.getCurrentLevelId()).map(l -> l.getCode()).orElse(null);
        return new UserDto(u.getId(), u.getEmail(), p.getDisplayName(), new ArrayList<>(u.roleNames()), u.isActive(),
                langCode, levelCode, p.getDailyGoalMinutes(), p.isNotificationsEnabled(), p.isEmailNotificationsEnabled(),
                p.getAvatarKey() == null ? null : storage.publicUrl(p.getAvatarKey()), u.getCreatedAt());
    }
}
