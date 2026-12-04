package dev.reanhamkke.practice;

import java.util.List;

public record AnswerPayload(List<Long> selectedOptionIds, String text, List<Long> orderedOptionIds, List<Pair> pairs) {
    public record Pair(Long leftId, Long rightId) {}

    public static AnswerPayload empty() { return new AnswerPayload(null, null, null, null); }
}
