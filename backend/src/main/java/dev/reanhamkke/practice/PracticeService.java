package dev.reanhamkke.practice;

import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.TimeService;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.media.MediaService;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

@Service
public class PracticeService {
    private final ExerciseRepository exercises;
    private final QuizRepository quizzes;
    private final QuizAttemptRepository attempts;
    private final ExerciseAttemptRepository exerciseAttempts;
    private final CurriculumAccess access;
    private final LearnerCurriculumService curriculum;
    private final CourseRepository courses;
    private final LearningPathRepository paths;
    private final RecommendationService recommendations;
    private final MediaService media;
    private final TimeService time;
    private final JdbcTemplate jdbc;

    public PracticeService(ExerciseRepository exercises, QuizRepository quizzes, QuizAttemptRepository attempts,
                           ExerciseAttemptRepository exerciseAttempts, CurriculumAccess access,
                           LearnerCurriculumService curriculum, CourseRepository courses, LearningPathRepository paths,
                           RecommendationService recommendations, MediaService media, TimeService time,
                           JdbcTemplate jdbc) {
        this.exercises = exercises;
        this.quizzes = quizzes;
        this.attempts = attempts;
        this.exerciseAttempts = exerciseAttempts;
        this.access = access;
        this.curriculum = curriculum;
        this.courses = courses;
        this.paths = paths;
        this.recommendations = recommendations;
        this.media = media;
        this.time = time;
        this.jdbc = jdbc;
    }

    public record SubmittedAnswer(Long questionId, AnswerPayload answer) {}

    // ---------- mapping (learner view: no answer keys) ----------

    private static long scrambleKey(ExerciseOption o) {
        return Long.hashCode(o.getId() * 0x9E3779B97F4A7C15L) ^ (o.getId() >>> 3);
    }

    public QuestionDto toQuestionDto(Exercise e, int orderIndex) {
        List<ExerciseOption> opts = new ArrayList<>(e.getOptions());
        boolean scramble = e.getType() == QuestionType.SENTENCE_ORDERING || e.getType() == QuestionType.MATCHING;
        if (scramble) {
            // Stable shuffle so the stored order never reveals the answer.
            opts.sort(Comparator.comparing((ExerciseOption o) -> o.getSide() == null ? "" : o.getSide().name())
                    .thenComparingLong(PracticeService::scrambleKey));
        }
        List<QuestionDto.OptionDto> options = opts.stream().map(o -> new QuestionDto.OptionDto(o.getId(), o.getText(),
                e.getType() == QuestionType.MATCHING && o.getSide() != null ? o.getSide().name() : null)).toList();
        return new QuestionDto(e.getId(), orderIndex, e.getType(), e.getPrompt(), e.getInstructions(), options,
                e.getPassage(), media.urlFor(e.getMediaId()), e.getTopic());
    }

    // ---------- lesson practice ----------

    private List<Exercise> publishedLessonExercises(Long lessonId) {
        return exercises.findByLessonIdAndStatusOrderByOrderIndexAscIdAsc(lessonId, ContentStatus.PUBLISHED);
    }

    @Transactional(readOnly = true)
    public List<QuestionDto> lessonExercises(Long userId, Long lessonId) {
        CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
        access.requireUnlocked(userId, lc.lesson());
        List<Exercise> list = publishedLessonExercises(lessonId);
        List<QuestionDto> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) out.add(toQuestionDto(list.get(i), i));
        return out;
    }

    @Transactional
    public QuestionResultDto submitExercise(Long userId, Long exerciseId, AnswerPayload answer) {
        Exercise e = exercises.findById(exerciseId).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Exercise"));
        if (e.getLessonId() != null) {
            CurriculumAccess.LessonContext lc = access.requireVisibleLesson(e.getLessonId());
            access.requireUnlocked(userId, lc.lesson());
            curriculum.ensureStarted(userId, lc);
        } else {
            Integer inPublishedQuiz = jdbc.queryForObject("""
                    SELECT count(*) FROM quiz_questions qq JOIN quizzes q ON q.id = qq.quiz_id
                    WHERE qq.exercise_id = ? AND q.status = 'PUBLISHED'""", Integer.class, exerciseId);
            if (inPublishedQuiz == null || inPublishedQuiz == 0) throw ApiException.notFound("Exercise");
        }
        AnswerScorer.Scored s = AnswerScorer.score(e, answer);
        Instant now = time.now();
        exerciseAttempts.save(new ExerciseAttempt(userId, e.getId(), null, answer, s.correct(), now));
        recordWriting(userId, e, answer, s.correct(), now);
        return new QuestionResultDto(e.getId(), s.correct(), s.yourAnswer(), s.correctAnswer(),
                AnswerScorer.explanationFor(e), e.getTopic());
    }

    @Transactional
    public AssessmentResultDto submitLessonPractice(Long userId, Long lessonId, List<SubmittedAnswer> answers,
                                                    Integer durationSeconds) {
        CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
        access.requireUnlocked(userId, lc.lesson());
        List<Exercise> qs = publishedLessonExercises(lessonId);
        if (qs.isEmpty()) throw ApiException.badRequest("This lesson has no practice questions");
        curriculum.ensureStarted(userId, lc);
        return assess(userId, QuizAttempt.Kind.LESSON_PRACTICE, null, lessonId, lc.lesson().getTitle() + " — Practice",
                lc.lesson().getPracticePassMark(), qs, answers, durationSeconds, lc.language().getId(), time.now());
    }

    // ---------- course quiz ----------

    private record QuizCtx(Quiz quiz, Course course, Long languageId) {}

    private QuizCtx requireVisibleQuiz(Long quizId) {
        Quiz q = quizzes.findById(quizId).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                .orElseThrow(() -> ApiException.notFound("Quiz"));
        Course c = access.requireVisibleCourse(q.getCourseId());
        return new QuizCtx(q, c, paths.findById(c.getPathId()).orElseThrow().getLanguageId());
    }

    private List<Exercise> quizQuestions(Quiz q) {
        Map<Long, Exercise> byId = exercises.findAllById(q.getQuestionIds()).stream()
                .filter(e -> e.getStatus() == ContentStatus.PUBLISHED)
                .collect(Collectors.toMap(Exercise::getId, Function.identity()));
        return q.getQuestionIds().stream().filter(byId::containsKey).distinct().map(byId::get).toList();
    }

    @Transactional(readOnly = true)
    public QuizDto quiz(Long userId, Long quizId) {
        QuizCtx qc = requireVisibleQuiz(quizId);
        List<Exercise> qs = new ArrayList<>(quizQuestions(qc.quiz()));
        if (qc.quiz().isShuffleQuestions()) Collections.shuffle(qs);
        List<QuestionDto> dtos = new ArrayList<>();
        for (int i = 0; i < qs.size(); i++) dtos.add(toQuestionDto(qs.get(i), i));
        return new QuizDto(qc.quiz().getId(), qc.quiz().getTitle(), qc.course().getId(), qc.course().getTitle(),
                qc.quiz().getPassMark(), qc.quiz().getTimeLimitSeconds(), dtos);
    }

    @Transactional
    public AssessmentResultDto submitQuiz(Long userId, Long quizId, List<SubmittedAnswer> answers,
                                          Integer durationSeconds) {
        QuizCtx qc = requireVisibleQuiz(quizId);
        List<Exercise> qs = quizQuestions(qc.quiz());
        if (qs.isEmpty()) throw ApiException.badRequest("This quiz has no questions");
        return assess(userId, QuizAttempt.Kind.QUIZ, quizId, null, qc.quiz().getTitle(), qc.quiz().getPassMark(), qs,
                answers, durationSeconds, qc.languageId(), time.now());
    }

    @Transactional(readOnly = true)
    public List<QuizAttemptSummaryDto> myAttempts(Long userId) {
        return attempts.findByUserIdOrderBySubmittedAtDescIdDesc(userId).stream().map(QuizAttemptSummaryDto::of).toList();
    }

    // ---------- shared scoring ----------

    /** Scores every question server-side, persists the attempt + per-question rows, and derives weak topics. */
    @Transactional
    public AssessmentResultDto assess(Long userId, QuizAttempt.Kind kind, Long quizId, Long lessonId, String title,
                                      int passMark, List<Exercise> questions, List<SubmittedAnswer> answers,
                                      Integer durationSeconds, Long languageId, Instant submittedAt) {
        Map<Long, AnswerPayload> byQuestion = new HashMap<>();
        if (answers != null) {
            for (SubmittedAnswer a : answers) {
                if (a != null && a.questionId() != null) byQuestion.put(a.questionId(), a.answer());
            }
        }
        List<QuestionResultDto> results = new ArrayList<>();
        List<Exercise> missed = new ArrayList<>();
        Map<String, Integer> missedByTopic = new LinkedHashMap<>();
        int correct = 0;
        for (Exercise e : questions) {
            AnswerScorer.Scored s = AnswerScorer.score(e, byQuestion.get(e.getId()));
            if (s.correct()) correct++;
            else {
                missed.add(e);
                missedByTopic.merge(e.getTopic(), 1, Integer::sum);
            }
            results.add(new QuestionResultDto(e.getId(), s.correct(), s.yourAnswer(), s.correctAnswer(),
                    AnswerScorer.explanationFor(e), e.getTopic()));
        }
        int total = questions.size();
        int score = (int) Math.round(100.0 * correct / total);
        boolean passed = score >= passMark;
        List<WeakTopicDto> weak = missedByTopic.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .map(en -> new WeakTopicDto(en.getKey(), en.getValue())).toList();

        QuizAttempt a = new QuizAttempt();
        a.setUserId(userId);
        a.setKind(kind);
        a.setQuizId(quizId);
        a.setLessonId(lessonId);
        a.setTitle(title);
        a.setScore(score);
        a.setCorrectCount(correct);
        a.setTotalCount(total);
        a.setPassed(passed);
        a.setPassMark(passMark);
        a.setDurationSeconds(durationSeconds);
        List<Object> stored = new ArrayList<>();
        for (Exercise e : questions) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("questionId", e.getId());
            m.put("answer", byQuestion.get(e.getId()));
            stored.add(m);
        }
        a.setAnswers(stored);
        a.setResults(results);
        a.setWeakTopics(weak);
        a.setSubmittedAt(submittedAt);
        a = attempts.save(a);
        for (int i = 0; i < questions.size(); i++) {
            Exercise e = questions.get(i);
            AnswerPayload ap = byQuestion.get(e.getId());
            exerciseAttempts.save(new ExerciseAttempt(userId, e.getId(), a.getId(),
                    ap == null ? AnswerPayload.empty() : ap, results.get(i).correct(), submittedAt));
            recordWriting(userId, e, ap, results.get(i).correct(), submittedAt);
        }
        AssessmentResultDto.Recommendation rec = passed && weak.isEmpty() ? null
                : recommendations.recommend(languageId, weak, missed).orElse(null);
        return new AssessmentResultDto(a.getId(), quizId != null ? quizId : lessonId, kind.name(), title, score,
                correct, total, passed, passMark, results, weak, rec, submittedAt);
    }

    private void recordWriting(Long userId, Exercise e, AnswerPayload ap, boolean correct, Instant at) {
        if (e.getType() != QuestionType.WRITING || ap == null || ap.text() == null || ap.text().isBlank()) return;
        jdbc.update("INSERT INTO writing_submissions (user_id, exercise_id, lesson_id, text, correct, created_at) "
                        + "VALUES (?,?,?,?,?,?)", userId, e.getId(), e.getLessonId(), ap.text().trim(), correct,
                java.sql.Timestamp.from(at));
    }
}
