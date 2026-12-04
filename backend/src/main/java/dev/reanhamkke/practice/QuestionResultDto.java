package dev.reanhamkke.practice;

public record QuestionResultDto(Long questionId, boolean correct, String yourAnswer, String correctAnswer,
                                String explanation, String topic) {}
