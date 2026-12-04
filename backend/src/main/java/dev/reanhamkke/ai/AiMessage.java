package dev.reanhamkke.ai;

import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "ai_messages")
public class AiMessage {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "conversation_id", nullable = false)
    private Long conversationId;
    @Column(nullable = false)
    private String role;
    @Column(nullable = false)
    private String content;
    @Column(name = "lesson_based")
    private String lessonBased;
    @Column(name = "ai_generated")
    private String aiGenerated;
    @Column(name = "practice_question")
    private String practiceQuestion;
    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<AiDtos.SourceDto> sources = new ArrayList<>();
    private String provider;
    @Column(name = "dev_adapter", nullable = false)
    private boolean devAdapter;
    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    protected AiMessage() {}

    public AiMessage(Long conversationId, String role, String content) {
        this.conversationId = conversationId;
        this.role = role;
        this.content = content;
    }

    public Long getId() { return id; }
    public Long getConversationId() { return conversationId; }
    public String getRole() { return role; }
    public String getContent() { return content; }
    public String getLessonBased() { return lessonBased; }
    public String getAiGenerated() { return aiGenerated; }
    public String getPracticeQuestion() { return practiceQuestion; }
    public List<AiDtos.SourceDto> getSources() { return sources; }
    public String getProvider() { return provider; }
    public boolean isDevAdapter() { return devAdapter; }
    public Instant getCreatedAt() { return createdAt; }

    public void setAnswer(String lessonBased, String aiGenerated, String practiceQuestion,
                          List<AiDtos.SourceDto> sources, String provider, boolean devAdapter) {
        this.lessonBased = lessonBased;
        this.aiGenerated = aiGenerated;
        this.practiceQuestion = practiceQuestion;
        this.sources = sources;
        this.provider = provider;
        this.devAdapter = devAdapter;
    }
}
