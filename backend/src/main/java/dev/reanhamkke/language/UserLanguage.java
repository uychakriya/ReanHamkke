package dev.reanhamkke.language;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "user_languages")
public class UserLanguage extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "language_id", nullable = false)
    private Long languageId;
    @Column(name = "level_id")
    private Long levelId;
    @Column(name = "is_current", nullable = false)
    private boolean current;

    protected UserLanguage() {}

    public UserLanguage(Long userId, Long languageId, Long levelId, boolean current) {
        this.userId = userId;
        this.languageId = languageId;
        this.levelId = levelId;
        this.current = current;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getLanguageId() { return languageId; }
    public Long getLevelId() { return levelId; }
    public void setLevelId(Long levelId) { this.levelId = levelId; }
    public boolean isCurrent() { return current; }
    public void setCurrent(boolean current) { this.current = current; }
}
