package dev.reanhamkke.user;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "user_profiles")
public class UserProfile extends BaseEntity {
    @Id
    @Column(name = "user_id")
    private Long userId;

    @MapsId
    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(name = "current_language_id")
    private Long currentLanguageId;

    @Column(name = "current_level_id")
    private Long currentLevelId;

    @Column(name = "daily_goal_minutes", nullable = false)
    private int dailyGoalMinutes = 15;

    @Column(name = "notifications_enabled", nullable = false)
    private boolean notificationsEnabled = true;

    public Long getUserId() { return userId; }
    public User getUser() { return user; }
    void setUser(User user) { this.user = user; }
    public String getDisplayName() { return displayName; }
    public void setDisplayName(String displayName) { this.displayName = displayName; }
    public Long getCurrentLanguageId() { return currentLanguageId; }
    public void setCurrentLanguageId(Long currentLanguageId) { this.currentLanguageId = currentLanguageId; }
    public Long getCurrentLevelId() { return currentLevelId; }
    public void setCurrentLevelId(Long currentLevelId) { this.currentLevelId = currentLevelId; }
    public int getDailyGoalMinutes() { return dailyGoalMinutes; }
    public void setDailyGoalMinutes(int dailyGoalMinutes) { this.dailyGoalMinutes = dailyGoalMinutes; }
    @Column(name = "email_notifications_enabled", nullable = false)
    private boolean emailNotificationsEnabled = true;

    @Column(name = "avatar_key")
    private String avatarKey;

    public String getAvatarKey() { return avatarKey; }
    public void setAvatarKey(String avatarKey) { this.avatarKey = avatarKey; }
    public boolean isEmailNotificationsEnabled() { return emailNotificationsEnabled; }
    public void setEmailNotificationsEnabled(boolean emailNotificationsEnabled) { this.emailNotificationsEnabled = emailNotificationsEnabled; }
    public boolean isNotificationsEnabled() { return notificationsEnabled; }
    public void setNotificationsEnabled(boolean notificationsEnabled) { this.notificationsEnabled = notificationsEnabled; }
}
