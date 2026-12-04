package dev.reanhamkke.practice;

import java.util.List;

public record QuizDto(Long id, String title, Long courseId, String courseTitle, int passMark, Integer timeLimitSeconds,
                      List<QuestionDto> questions) {}
