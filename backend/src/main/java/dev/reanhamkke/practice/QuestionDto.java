package dev.reanhamkke.practice;

import com.fasterxml.jackson.annotation.JsonInclude;

import java.util.List;

/** Learner-facing question: never contains correctness, match keys or order positions. */
public record QuestionDto(Long id, int orderIndex, QuestionType type, String prompt, String instructions,
                          List<OptionDto> options, String passage, String mediaUrl, String topic) {
    @JsonInclude(JsonInclude.Include.NON_NULL)
    public record OptionDto(Long id, String text, String side) {}
}
