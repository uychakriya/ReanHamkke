package dev.reanhamkke.ai;

import dev.reanhamkke.common.BaseEntity;
import jakarta.persistence.*;

@Entity
@Table(name = "ai_conversations")
public class AiConversation extends BaseEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "user_id", nullable = false)
    private Long userId;
    @Column(name = "lesson_id")
    private Long lessonId;
    @Column(nullable = false)
    private String title;

    protected AiConversation() {}

    public AiConversation(Long userId, Long lessonId, String title) {
        this.userId = userId;
        this.lessonId = lessonId;
        this.title = title;
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public Long getLessonId() { return lessonId; }
    public String getTitle() { return title; }
}
