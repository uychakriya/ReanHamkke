package dev.reanhamkke.seed;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.common.Skill;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.*;
import dev.reanhamkke.practice.*;
import dev.reanhamkke.vocabulary.Vocabulary;
import dev.reanhamkke.vocabulary.VocabularyRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.io.IOException;
import java.io.InputStream;
import java.io.UncheckedIOException;
import java.util.*;

/**
 * Loads the demonstration Korean curriculum from classpath:seed/*.json. Runs only when the language is absent,
 * so it is idempotent and never overwrites admin edits.
 */
@Component
public class CurriculumSeeder {
    private static final Logger log = LoggerFactory.getLogger(CurriculumSeeder.class);

    private final ObjectMapper om;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LearningPathRepository paths;
    private final CourseRepository courses;
    private final LessonRepository lessons;
    private final GrammarTopicRepository grammar;
    private final VocabularyRepository vocabulary;
    private final ExerciseRepository exercises;
    private final QuizRepository quizzes;

    public CurriculumSeeder(ObjectMapper om, LanguageRepository languages, LearningLevelRepository levels,
                            LearningPathRepository paths, CourseRepository courses, LessonRepository lessons,
                            GrammarTopicRepository grammar, VocabularyRepository vocabulary,
                            ExerciseRepository exercises, QuizRepository quizzes) {
        this.om = om;
        this.languages = languages;
        this.levels = levels;
        this.paths = paths;
        this.courses = courses;
        this.lessons = lessons;
        this.grammar = grammar;
        this.vocabulary = vocabulary;
        this.exercises = exercises;
        this.quizzes = quizzes;
    }

    private JsonNode read(String path) {
        try (InputStream in = new ClassPathResource(path).getInputStream()) {
            return om.readTree(in);
        } catch (IOException e) {
            throw new UncheckedIOException(e);
        }
    }

    @Transactional
    public boolean seedIfAbsent() {
        JsonNode root = read("seed/korean-curriculum.json");
        String code = root.at("/language/code").asText();
        if (languages.findByCode(code).isPresent()) return false;

        Language lang = new Language();
        lang.setCode(code);
        lang.setName(root.at("/language/name").asText());
        lang.setNativeName(root.at("/language/nativeName").asText());
        lang.setOrderIndex(0);
        lang = languages.save(lang);
        Long langId = lang.getId();

        Map<String, LearningLevel> levelByCode = new HashMap<>();
        for (JsonNode n : root.get("levels")) {
            LearningLevel l = new LearningLevel();
            l.setLanguageId(langId);
            l.setCode(n.get("code").asText());
            l.setName(n.get("name").asText());
            l.setOrderIndex(n.get("orderIndex").asInt());
            levelByCode.put(l.getCode(), levels.save(l));
        }

        Map<String, Long> grammarByTitle = new HashMap<>();
        for (JsonNode n : root.get("grammarTopics")) {
            GrammarTopic g = new GrammarTopic();
            g.setLanguageId(langId);
            g.setTitle(n.get("title").asText());
            g.setPattern(n.path("pattern").asText(""));
            g.setSummary(n.path("summary").asText(""));
            grammarByTitle.put(g.getTitle(), grammar.save(g).getId());
        }

        Map<String, Long> vocabByTerm = new HashMap<>();
        for (JsonNode n : read("seed/korean-vocabulary.json")) {
            Vocabulary v = new Vocabulary();
            v.setLanguageId(langId);
            v.setTerm(n.get("term").asText());
            v.setRomanization(n.path("rom").asText(""));
            v.setMeaning(n.get("meaning").asText());
            v.setPartOfSpeech(text(n, "pos"));
            v.setExampleSentence(text(n, "ex"));
            v.setExampleTranslation(text(n, "exT"));
            v.setTopic(text(n, "topic"));
            vocabByTerm.put(v.getTerm(), vocabulary.save(v).getId());
        }

        Map<String, Long> lessonByTitle = new HashMap<>();
        List<Lesson> allLessons = new ArrayList<>();
        int pathOrder = 0;
        for (JsonNode pn : root.get("paths")) {
            LearningPath p = new LearningPath();
            p.setLanguageId(langId);
            p.setLevelId(levelByCode.get(pn.get("level").asText()).getId());
            p.setTitle(pn.get("title").asText());
            p.setDescription(pn.path("description").asText(""));
            List<String> objectives = new ArrayList<>();
            pn.path("objectives").forEach(o -> objectives.add(o.asText()));
            p.setObjectives(objectives);
            p.setOrderIndex(pathOrder++);
            p.setStatus(ContentStatus.valueOf(pn.path("status").asText("PUBLISHED")));
            p = paths.save(p);

            Lesson previousInPath = null;
            int courseOrder = 0;
            for (JsonNode cn : pn.get("courses")) {
                Course c = new Course();
                c.setPathId(p.getId());
                c.setCode(cn.get("code").asText());
                c.setTitle(cn.get("title").asText());
                c.setDescription(cn.path("description").asText(""));
                c.setOrderIndex(courseOrder++);
                c.setEstimatedMinutes(cn.path("estimatedMinutes").asInt(0));
                c.setStatus(ContentStatus.valueOf(cn.path("status").asText("PUBLISHED")));
                c = courses.save(c);

                int lessonOrder = 0;
                for (JsonNode ln : cn.get("lessons")) {
                    Lesson l = new Lesson();
                    l.setCourseId(c.getId());
                    l.setTitle(ln.get("title").asText());
                    l.setSubtitle(text(ln, "subtitle"));
                    l.setSummary(text(ln, "summary"));
                    l.setSkill(Skill.valueOf(ln.get("skill").asText()));
                    l.setOrderIndex(lessonOrder++);
                    l.setEstimatedMinutes(ln.path("minutes").asInt(10));
                    l.setStatus(ContentStatus.valueOf(ln.path("status").asText("PUBLISHED")));
                    int s = 0;
                    for (JsonNode sn : ln.path("sections")) {
                        LessonSection sec = new LessonSection();
                        sec.setType(LessonSection.Type.valueOf(sn.get("type").asText()));
                        sec.setTitle(sn.get("title").asText());
                        sec.setBody(text(sn, "body"));
                        sec.setData(om.convertValue(sn.path("data").isMissingNode() ? om.createObjectNode() : sn.get("data"),
                                Map.class));
                        sec.setOrderIndex(s++);
                        l.addSection(sec);
                    }
                    ln.path("vocab").forEach(t -> l.getVocabularyIds().add(require(vocabByTerm, t.asText(), "vocab")));
                    ln.path("grammar").forEach(t -> l.getGrammarTopicIds().add(require(grammarByTitle, t.asText(), "grammar")));
                    if (ln.has("prereqs")) {
                        ln.get("prereqs").forEach(t -> l.getPrerequisiteIds().add(require(lessonByTitle, t.asText(), "lesson")));
                    } else if (previousInPath != null) {
                        l.getPrerequisiteIds().add(previousInPath.getId());
                    }
                    Lesson saved = lessons.save(l);
                    lessonByTitle.put(saved.getTitle(), saved.getId());
                    allLessons.add(saved);
                    previousInPath = saved;

                    int q = 0;
                    for (JsonNode qn : ln.path("exercises")) {
                        Exercise e = buildQuestion(qn, saved.getSkill());
                        e.setLessonId(saved.getId());
                        e.setOrderIndex(q++);
                        exercises.save(e);
                    }
                }

                JsonNode qz = cn.get("quiz");
                if (qz != null) {
                    Quiz quiz = new Quiz();
                    quiz.setCourseId(c.getId());
                    quiz.setTitle(qz.get("title").asText());
                    quiz.setPassMark(qz.path("passMark").asInt(70));
                    quiz.setTimeLimitSeconds(qz.has("timeLimitSeconds") ? qz.get("timeLimitSeconds").asInt() : null);
                    quiz.setStatus(ContentStatus.PUBLISHED);
                    int q = 0;
                    for (JsonNode qn : qz.get("questions")) {
                        Exercise e = buildQuestion(qn, Skill.GRAMMAR);
                        e.setOrderIndex(q++);
                        quiz.getQuestionIds().add(exercises.save(e).getId());
                    }
                    quizzes.save(quiz);
                }
            }
        }

        // Resolve LINKS sections that point at other lessons by title.
        for (Lesson l : allLessons) {
            for (LessonSection s : l.getSections()) {
                if (s.getType() != LessonSection.Type.LINKS) continue;
                Map<String, Object> data = new LinkedHashMap<>(s.getData());
                List<Map<String, Object>> links = new ArrayList<>();
                for (Object o : (List<?>) data.getOrDefault("links", List.of())) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> link = new LinkedHashMap<>((Map<String, Object>) o);
                    Object title = link.remove("lessonTitle");
                    if (title != null && lessonByTitle.containsKey(title.toString())) {
                        link.put("lessonId", lessonByTitle.get(title.toString()));
                    }
                    links.add(link);
                }
                data.put("links", links);
                s.setData(data);
            }
        }
        log.info("Seeded demonstration curriculum: {} lessons, {} words, {} quizzes", allLessons.size(),
                vocabByTerm.size(), quizzes.count());
        return true;
    }

    private static Long require(Map<String, Long> map, String key, String what) {
        Long id = map.get(key);
        if (id == null) throw new IllegalStateException("Seed references unknown " + what + ": " + key);
        return id;
    }

    private static String text(JsonNode n, String field) {
        JsonNode v = n.get(field);
        return v == null || v.isNull() || v.asText().isEmpty() ? null : v.asText();
    }

    /** Expands the compact seed notation (options "*x", order, pairs, answers) into a question with an answer key. */
    private Exercise buildQuestion(JsonNode qn, Skill defaultSkill) {
        Exercise e = new Exercise();
        e.setType(QuestionType.valueOf(qn.get("type").asText()));
        e.setSkill(qn.has("skill") ? Skill.valueOf(qn.get("skill").asText()) : defaultSkill);
        e.setPrompt(qn.get("prompt").asText());
        e.setInstructions(text(qn, "instructions"));
        e.setPassage(text(qn, "passage"));
        e.setTopic(qn.get("topic").asText());
        e.setExplanation(qn.path("explanation").asText(""));
        e.setStatus(ContentStatus.PUBLISHED);
        List<String> answers = new ArrayList<>();
        qn.path("answers").forEach(a -> answers.add(a.asText()));
        e.setAcceptedAnswers(answers);
        for (JsonNode o : qn.path("options")) {
            String t = o.asText();
            boolean correct = t.startsWith("*");
            e.addOption(new ExerciseOption(correct ? t.substring(1) : t, correct, null, null, null));
        }
        int pos = 0;
        for (JsonNode o : qn.path("order")) {
            e.addOption(new ExerciseOption(o.asText(), false, null, null, ++pos));
        }
        int k = 0;
        for (JsonNode pair : qn.path("pairs")) {
            String key = "k" + (++k);
            e.addOption(new ExerciseOption(pair.get(0).asText(), false, ExerciseOption.Side.LEFT, key, null));
        }
        k = 0;
        for (JsonNode pair : qn.path("pairs")) {
            String key = "k" + (++k);
            e.addOption(new ExerciseOption(pair.get(1).asText(), false, ExerciseOption.Side.RIGHT, key, null));
        }
        return e;
    }
}
