package dev.reanhamkke.ai;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;

public final class AiDtos {
    private AiDtos() {}

    public enum TutorIntent { ASK, EXPLAIN, SIMPLIFY, TRANSLATE, EXAMPLES, COMPARE, CORRECT_WRITING, EXPLAIN_WRONG_ANSWER }

    public record TutorRequest(Long conversationId, Long lessonId, @Size(max = 1000) String selectedText,
                               @NotBlank @Size(max = 1000) String question, TutorIntent intent, Long questionId,
                               @Size(max = 1000) String learnerAnswer) {}

    public record SourceDto(String type, Long id, String title) {}

    public record AiMessageDto(Long id, String role, String content, String lessonBased, String aiGenerated,
                               String practiceQuestion, List<SourceDto> sources, String provider, boolean devAdapter,
                               Instant createdAt) {
        public static AiMessageDto of(AiMessage m) {
            return new AiMessageDto(m.getId(), m.getRole(), m.getContent(), m.getLessonBased(), m.getAiGenerated(),
                    m.getPracticeQuestion(), m.getSources(), m.getProvider(), m.isDevAdapter(), m.getCreatedAt());
        }
    }

    public record TutorResponse(Long conversationId, AiMessageDto userMessage, AiMessageDto reply) {}

    public record ConversationSummaryDto(Long id, String title, Long lessonId, String lessonTitle, Instant updatedAt,
                                         long messageCount) {}

    public record ConversationDto(Long id, String title, Long lessonId, List<AiMessageDto> messages) {}

    public record AiStatusDto(String provider, String model, boolean devAdapter, boolean enabled) {}

    // ---- internal FastAPI contract ----
    public record UpstreamUser(Long id, String displayName) {}
    public record UpstreamLesson(Long id, String title, String topic) {}
    public record UpstreamTurn(String role, String content) {}
    public record UpstreamDocument(String type, long id, String title, String text) {}
    public record UpstreamRequest(UpstreamUser user, String language, String level, String course,
                                  UpstreamLesson lesson, String selectedText, String question, String intent,
                                  String learnerAnswer, List<UpstreamTurn> history, List<UpstreamDocument> documents) {}
    public record UpstreamSourceId(String type, long id) {}
    public record UpstreamResponse(String lessonBased, String aiGenerated, String practiceQuestion,
                                   List<UpstreamSourceId> sourceIds, String provider, String model,
                                   boolean devAdapter) {}
    public record UpstreamHealth(String status, String provider, String model, boolean devAdapter) {}
}
