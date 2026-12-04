package dev.reanhamkke.curriculum;

import dev.reanhamkke.common.BaseEntity;
import dev.reanhamkke.common.ContentStatus;
import jakarta.persistence.*;

@Entity
@Table(name = "grammar_topics")
public class GrammarTopic extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "language_id", nullable = false)
    private Long languageId;
    @Column(nullable = false)
    private String title;
    @Column(nullable = false)
    private String pattern = "";
    @Column(nullable = false)
    private String summary = "";
    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private ContentStatus status = ContentStatus.PUBLISHED;

    public Long getId() { return id; }
    public Long getLanguageId() { return languageId; }
    public void setLanguageId(Long languageId) { this.languageId = languageId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getPattern() { return pattern; }
    public void setPattern(String pattern) { this.pattern = pattern == null ? "" : pattern; }
    public String getSummary() { return summary; }
    public void setSummary(String summary) { this.summary = summary == null ? "" : summary; }
    public ContentStatus getStatus() { return status; }
    public void setStatus(ContentStatus status) { this.status = status; }
}
