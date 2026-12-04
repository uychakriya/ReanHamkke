package dev.reanhamkke.practice;

import dev.reanhamkke.auth.CurrentUser;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/v1")
public class PracticeController {
    private final PracticeService service;

    public PracticeController(PracticeService service) {
        this.service = service;
    }

    /** { questionId, selectedOptionIds?, text?, orderedOptionIds?, pairs? } */
    public record AnswerItem(@NotNull Long questionId, List<Long> selectedOptionIds, String text,
                             List<Long> orderedOptionIds, List<AnswerPayload.Pair> pairs) {
        PracticeService.SubmittedAnswer toSubmitted() {
            return new PracticeService.SubmittedAnswer(questionId,
                    new AnswerPayload(selectedOptionIds, text, orderedOptionIds, pairs));
        }
    }

    public record SubmitRequest(@NotNull List<@Valid AnswerItem> answers,
                                @Min(0) @Max(86_400) Integer durationSeconds) {
        List<PracticeService.SubmittedAnswer> submitted() {
            return answers.stream().map(AnswerItem::toSubmitted).toList();
        }
    }

    @GetMapping("/lessons/{lessonId}/exercises")
    public List<QuestionDto> lessonExercises(@PathVariable Long lessonId) {
        return service.lessonExercises(CurrentUser.id(), lessonId);
    }

    @PostMapping("/exercises/{exerciseId}/submit")
    public QuestionResultDto submitExercise(@PathVariable Long exerciseId, @RequestBody AnswerPayload answer) {
        return service.submitExercise(CurrentUser.id(), exerciseId, answer);
    }

    @PostMapping("/lessons/{lessonId}/exercises/submit")
    public AssessmentResultDto submitLesson(@PathVariable Long lessonId, @Valid @RequestBody SubmitRequest req) {
        return service.submitLessonPractice(CurrentUser.id(), lessonId, req.submitted(), req.durationSeconds());
    }

    @GetMapping("/quizzes/{quizId}")
    public QuizDto quiz(@PathVariable Long quizId) {
        return service.quiz(CurrentUser.id(), quizId);
    }

    @PostMapping("/quizzes/{quizId}/submit")
    public AssessmentResultDto submitQuiz(@PathVariable Long quizId, @Valid @RequestBody SubmitRequest req) {
        return service.submitQuiz(CurrentUser.id(), quizId, req.submitted(), req.durationSeconds());
    }

    @GetMapping("/users/me/quiz-attempts")
    public List<QuizAttemptSummaryDto> attempts() {
        return service.myAttempts(CurrentUser.id());
    }
}
