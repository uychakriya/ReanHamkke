package dev.reanhamkke.user;

import dev.reanhamkke.auth.RefreshTokenRepository;
import dev.reanhamkke.common.ApiError;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.language.*;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.List;

@Service
public class UserService {
    private final UserRepository users;
    private final RoleRepository roles;
    private final UserMapper mapper;
    private final PasswordEncoder encoder;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final UserLanguageRepository userLanguages;
    private final RefreshTokenRepository refreshTokens;

    public UserService(UserRepository users, RoleRepository roles, UserMapper mapper, PasswordEncoder encoder,
                       LanguageRepository languages, LearningLevelRepository levels,
                       UserLanguageRepository userLanguages, RefreshTokenRepository refreshTokens) {
        this.users = users;
        this.roles = roles;
        this.mapper = mapper;
        this.encoder = encoder;
        this.languages = languages;
        this.levels = levels;
        this.userLanguages = userLanguages;
        this.refreshTokens = refreshTokens;
    }

    public User require(Long id) {
        return users.findById(id).orElseThrow(() -> ApiException.notFound("User"));
    }

    /** Creates a USER account with a profile; defaults the learning language to the first active language. */
    @Transactional
    public User createUser(String email, String rawPassword, String displayName, String... roleNames) {
        if (users.existsByEmailIgnoreCase(email)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_TAKEN", "An account with this email already exists",
                    List.of(new ApiError.FieldErrorDto("email", "Email is already registered")));
        }
        User u = new User();
        u.setEmail(email.trim().toLowerCase());
        // rawPassword is null for Google-only accounts.
        u.setPasswordHash(rawPassword == null ? null : encoder.encode(rawPassword));
        for (String r : roleNames.length == 0 ? new String[]{Role.USER} : roleNames) {
            u.getRoles().add(roles.findByName(r).orElseThrow());
        }
        UserProfile p = new UserProfile();
        p.setDisplayName(displayName.trim());
        u.setProfile(p);
        languages.findFirstByActiveTrueOrderByOrderIndexAscIdAsc().ifPresent(lang -> {
            p.setCurrentLanguageId(lang.getId());
            levels.findFirstByLanguageIdOrderByOrderIndexAsc(lang.getId()).ifPresent(l -> p.setCurrentLevelId(l.getId()));
        });
        u = users.save(u);
        if (p.getCurrentLanguageId() != null) {
            UserLanguage ul = new UserLanguage(u.getId(), p.getCurrentLanguageId(), p.getCurrentLevelId(), true);
            userLanguages.save(ul);
        }
        return u;
    }

    @Transactional(readOnly = true)
    public UserDto me(Long userId) {
        return mapper.toDto(require(userId));
    }

    /** emailNotificationsEnabled null = leave unchanged. */
    public record UpdateProfile(String displayName, int dailyGoalMinutes, boolean notificationsEnabled,
                                Boolean emailNotificationsEnabled) {}

    @Transactional
    public UserDto update(Long userId, UpdateProfile req) {
        User u = require(userId);
        u.getProfile().setDisplayName(req.displayName().trim());
        u.getProfile().setDailyGoalMinutes(req.dailyGoalMinutes());
        u.getProfile().setNotificationsEnabled(req.notificationsEnabled());
        if (req.emailNotificationsEnabled() != null) {
            u.getProfile().setEmailNotificationsEnabled(req.emailNotificationsEnabled());
        }
        u.getProfile().touch();
        return mapper.toDto(u);
    }

    @Transactional
    public void changePassword(Long userId, String current, String next) {
        User u = require(userId);
        if (!u.hasPassword()) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "NO_PASSWORD_SET",
                    "This account signs in with Google. Use \"Forgot password\" on the login page to set a password.",
                    List.of(new ApiError.FieldErrorDto("currentPassword", "This account has no password yet")));
        }
        if (!encoder.matches(current, u.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST, "INVALID_PASSWORD", "Current password is incorrect",
                    List.of(new ApiError.FieldErrorDto("currentPassword", "Current password is incorrect")));
        }
        u.setPasswordHash(encoder.encode(next));
        u.touch();
        refreshTokens.revokeAllForUser(userId, Instant.now());
    }

    public record UserLanguageDto(String languageCode, String languageName, String levelCode, String levelName,
                                  boolean current) {}

    @Transactional(readOnly = true)
    public List<UserLanguageDto> myLanguages(Long userId) {
        return userLanguages.findByUserIdOrderByIdAsc(userId).stream().map(ul -> {
            Language lang = languages.findById(ul.getLanguageId()).orElseThrow();
            LearningLevel level = ul.getLevelId() == null ? null : levels.findById(ul.getLevelId()).orElse(null);
            return new UserLanguageDto(lang.getCode(), lang.getName(), level == null ? null : level.getCode(),
                    level == null ? null : level.getName(), ul.isCurrent());
        }).toList();
    }

    @Transactional
    public UserDto setCurrentLanguage(Long userId, String languageCode, String levelCode) {
        User u = require(userId);
        Language lang = languages.findByCode(languageCode).filter(Language::isActive)
                .orElseThrow(() -> ApiException.notFound("Language"));
        LearningLevel level = levels.findByLanguageIdAndCode(lang.getId(), levelCode)
                .orElseThrow(() -> ApiException.notFound("Level"));
        userLanguages.findByUserIdOrderByIdAsc(userId).forEach(ul -> ul.setCurrent(false));
        UserLanguage ul = userLanguages.findByUserIdAndLanguageId(userId, lang.getId())
                .orElseGet(() -> new UserLanguage(userId, lang.getId(), level.getId(), true));
        ul.setLevelId(level.getId());
        ul.setCurrent(true);
        userLanguages.save(ul);
        u.getProfile().setCurrentLanguageId(lang.getId());
        u.getProfile().setCurrentLevelId(level.getId());
        u.getProfile().touch();
        return mapper.toDto(u);
    }
}
