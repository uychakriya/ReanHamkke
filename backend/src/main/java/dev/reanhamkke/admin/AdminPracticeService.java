package dev.reanhamkke.admin;

import dev.reanhamkke.admin.AdminDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import dev.reanhamkke.curriculum.Course;
import dev.reanhamkke.curriculum.CourseRepository;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonRepository;
import dev.reanhamkke.media.MediaService;
import dev.reanhamkke.practice.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.*;

/** Admin authoring of lesson exercises and course quizzes (includes answer keys). */
@Service
@PreAuthorize("hasRole('ADMIN')")
@Transactional
public class AdminPracticeService {
    private final ExerciseRepository exercises;
    private final QuizRepository quizzes;
    private final LessonRepository lessons;
    private final CourseRepository courses;
    private final MediaService media;
    private final JdbcTemplate jdbc;

    public AdminPracticeService(ExerciseRepository exercises, QuizRepository quizzes, LessonRepository lessons,
                                CourseRepository courses, MediaService media, JdbcTemplate jdbc) {
        this.exercises = exercises;
        this.quizzes = quizzes;
        this.lessons = lessons;
        this.courses = courses;
        this.media = media;
        this.jdbc = jdbc;
    }

    public AdminQuestionDto toDto(Exercise e, int orderIndex) {
        List<AdminOptionDto> opts = e.getOptions().stream().map(o -> new AdminOptionDto(o.getId(), o.getText(),
                o.isCorrect(), o.getSide() == null ? null : o.getSide().name(), o.getMatchKey(), o.getOrderPosition())).toList();
        return new AdminQuestionDto(e.getId(), orderIndex, e.getType(), e.getPrompt(), e.getInstructions(), opts,
                e.getPassage(), e.getMediaId(), media.urlFor(e.getMediaId()), e.getTopic(), e.getSkill(),
                e.getAcceptedAnswers(), e.getExplanation(), e.getStatus(), e.getLessonId());
    }

    /** Validates that the question has a usable answer key for its type. */
    static void validate(QuestionUpsert q) {
        List<AdminOptionDto> opts = Optional.ofNullable(q.options()).orElse(List.of());
        List<String> accepted = Optional.ofNullable(q.acceptedAnswers()).orElse(List.of());
        String err = switch (q.type()) {
            case MULTIPLE_CHOICE -> opts.size() < 2 || opts.stream().filter(AdminOptionDto::correct).count() != 1
                    ? "Multiple choice needs at least 2 options and exactly 1 correct option" : null;
            case MULTIPLE_SELECT -> opts.size() < 2 || opts.stream().noneMatch(AdminOptionDto::correct)
                    ? "Multiple select needs at least 2 options and at least 1 correct option" : null;
            case LISTENING, READING -> (opts.isEmpty() && accepted.isEmpty())
                    || (!opts.isEmpty() && opts.stream().filter(AdminOptionDto::correct).count() != 1)
                    ? "Listening/reading questions need options with exactly 1 correct option, or accepted answers" : null;
            case FILL_IN_BLANK, WRITING -> accepted.stream().allMatch(String::isBlank)
                    ? "Provide at least one accepted answer" : null;
            case SENTENCE_ORDERING -> opts.size() < 2 || opts.stream().anyMatch(o -> o.orderPosition() == null)
                    ? "Sentence ordering needs at least 2 options, each with an orderPosition" : null;
            case MATCHING -> {
                long left = opts.stream().filter(o -> "LEFT".equals(o.side())).count();
                long right = opts.stream().filter(o -> "RIGHT".equals(o.side())).count();
                yield left < 2 || left != right || opts.stream().anyMatch(o -> o.matchKey() == null || o.side() == null)
                        ? "Matching needs equal LEFT and RIGHT options (at least 2 each), each with a matchKey" : null;
            }
        };
        if (err != null) throw ApiException.badRequest(err);
    }

    private void apply(Exercise e, QuestionUpsert q, Skill defaultSkill) {
        validate(q);
        e.setType(q.type());
        e.setPrompt(q.prompt().trim());
        e.setInstructions(q.instructions());
        e.setPassage(q.passage());
        e.setMediaId(q.mediaId());
        e.setTopic(q.topic().trim());
        e.setSkill(q.skill() != null ? q.skill() : defaultSkill);
        e.setAcceptedAnswers(Optional.ofNullable(q.acceptedAnswers()).orElse(List.of()).stream()
                .filter(s -> !s.isBlank()).map(String::trim).toList());
        e.setExplanation(q.explanation());
        if (q.status() != null) e.setStatus(q.status());
        if (q.orderIndex() != null) e.setOrderIndex(q.orderIndex());
        // Replace options, keeping ids where they match so stored attempts stay meaningful.
        Map<Long, ExerciseOption> existing = new HashMap<>();
        e.getOptions().forEach(o -> existing.put(o.getId(), o));
        List<ExerciseOption> next = new ArrayList<>();
        for (AdminOptionDto od : Optional.ofNullable(q.options()).orElse(List.of())) {
            ExerciseOption o = od.id() != null && existing.containsKey(od.id()) ? existing.get(od.id()) : new ExerciseOption();
            o.setText(od.text().trim());
            o.setCorrect(od.correct());
            o.setSide(od.side() == null ? null : ExerciseOption.Side.valueOf(od.side()));
            o.setMatchKey(od.matchKey());
            o.setOrderPosition(od.orderPosition());
            next.add(o);
        }
        e.getOptions().removeIf(o -> !next.contains(o));
        for (int i = 0; i < next.size(); i++) {
            ExerciseOption o = next.get(i);
            if (!e.getOptions().contains(o)) e.addOption(o);
            o.setOrderIndex(i);
        }
    }

    // ---- lesson exercises ----
    @Transactional(readOnly = true)
    public List<AdminQuestionDto> lessonExercises(Long lessonId) {
        lessons.findById(lessonId).orElseThrow(() -> ApiException.notFound("Lesson"));
        List<Exercise> list = exercises.findByLessonIdOrderByOrderIndexAscIdAsc(lessonId);
        List<AdminQuestionDto> out = new ArrayList<>();
        for (int i = 0; i < list.size(); i++) out.add(toDto(list.get(i), i));
        return out;
    }

    public AdminQuestionDto createExercise(Long lessonId, QuestionUpsert q) {
        Lesson l = lessons.findById(lessonId).orElseThrow(() -> ApiException.notFound("Lesson"));
        Exercise e = new Exercise();
        e.setLessonId(lessonId);
        e.setOrderIndex(q.orderIndex() != null ? q.orderIndex() : exercises.findByLessonIdOrderByOrderIndexAscIdAsc(lessonId).size());
        apply(e, q, l.getSkill());
        e = exercises.save(e);
        return toDto(e, e.getOrderIndex());
    }

    public AdminQuestionDto updateExercise(Long id, QuestionUpsert q) {
        Exercise e = exercises.findById(id).orElseThrow(() -> ApiException.notFound("Exercise"));
        apply(e, q, e.getSkill());
        e.touch();
        exercises.flush();
        return toDto(e, e.getOrderIndex());
    }

    /** Hard-deletes unused questions; questions with learner attempts are archived to keep history. */
    public void deleteExercise(Long id) {
        Exercise e = exercises.findById(id).orElseThrow(() -> ApiException.notFound("Exercise"));
        Integer used = jdbc.queryForObject("SELECT count(*) FROM exercise_attempts WHERE exercise_id = ?", Integer.class, id);
        if (used != null && used > 0) {
            e.setStatus(ContentStatus.ARCHIVED);
            e.touch();
        } else {
            jdbc.update("DELETE FROM quiz_questions WHERE exercise_id = ?", id);
            exercises.delete(e);
        }
    }

    // ---- quizzes ----
    private AdminQuizDto toDto(Quiz q) {
        String courseTitle = courses.findById(q.getCourseId()).map(Course::getTitle).orElse(null);
        Map<Long, Exercise> byId = new HashMap<>();
        exercises.findAllById(q.getQuestionIds()).forEach(e -> byId.put(e.getId(), e));
        List<AdminQuestionDto> qs = new ArrayList<>();
        int i = 0;
        for (Long id : q.getQuestionIds()) if (byId.containsKey(id)) qs.add(toDto(byId.get(id), i++));
        return new AdminQuizDto(q.getId(), q.getCourseId(), courseTitle, q.getTitle(), q.getPassMark(),
                q.getTimeLimitSeconds(), q.isShuffleQuestions(), q.getStatus(), qs, q.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public List<AdminQuizDto> listQuizzes(Long courseId) {
        List<Quiz> list = courseId == null ? quizzes.findAllByOrderByCourseIdAscIdAsc() : quizzes.findByCourseIdOrderByIdAsc(courseId);
        return list.stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public AdminQuizDto getQuiz(Long id) {
        return toDto(quizzes.findById(id).orElseThrow(() -> ApiException.notFound("Quiz")));
    }

    public AdminQuizDto createQuiz(QuizUpsert req) {
        Quiz q = new Quiz();
        q.setStatus(ContentStatus.DRAFT);
        applyQuiz(q, req);
        q = quizzes.save(q);
        return toDto(q);
    }

    public AdminQuizDto updateQuiz(Long id, QuizUpsert req) {
        Quiz q = quizzes.findById(id).orElseThrow(() -> ApiException.notFound("Quiz"));
        applyQuiz(q, req);
        q.touch();
        quizzes.flush();
        return toDto(q);
    }

    private void applyQuiz(Quiz q, QuizUpsert req) {
        courses.findById(req.courseId()).orElseThrow(() -> ApiException.notFound("Course"));
        q.setCourseId(req.courseId());
        q.setTitle(req.title().trim());
        q.setPassMark(req.passMark());
        q.setTimeLimitSeconds(req.timeLimitSeconds());
        q.setShuffleQuestions(Boolean.TRUE.equals(req.shuffleQuestions()));
        if (req.status() != null) q.setStatus(req.status());
        if (req.questions() == null) return;
        List<Long> ids = new ArrayList<>();
        int i = 0;
        for (QuestionUpsert qu : req.questions()) {
            Exercise e = qu.id() == null ? new Exercise()
                    : exercises.findById(qu.id()).orElseThrow(() -> ApiException.notFound("Question " + qu.id()));
            apply(e, qu, Skill.GRAMMAR);
            e.setOrderIndex(i++);
            e = exercises.save(e);
            ids.add(e.getId());
        }
        Set<Long> removed = new HashSet<>(q.getQuestionIds());
        removed.removeAll(ids);
        q.getQuestionIds().clear();
        q.getQuestionIds().addAll(ids);
        // Quiz-only questions dropped from the quiz are archived rather than deleted (attempts reference them).
        exercises.findAllById(removed).stream().filter(e -> e.getLessonId() == null).forEach(e -> {
            e.setStatus(ContentStatus.ARCHIVED);
            e.touch();
        });
    }
}
