package dev.reanhamkke.ai;

import dev.reanhamkke.ai.AiDtos.*;
import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.curriculum.*;
import dev.reanhamkke.language.LanguageRepository;
import dev.reanhamkke.language.LearningLevelRepository;
import dev.reanhamkke.practice.AnswerScorer;
import dev.reanhamkke.practice.Exercise;
import dev.reanhamkke.practice.ExerciseAttemptRepository;
import dev.reanhamkke.practice.ExerciseRepository;
import dev.reanhamkke.user.User;
import dev.reanhamkke.user.UserService;
import dev.reanhamkke.vocabulary.VocabularyService;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.time.Duration;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Proxies learner questions to the FastAPI AI service with curated lesson content as grounding documents.
 * If the service is unreachable or failing, the learner gets 503 AI_UNAVAILABLE — answers are never fabricated.
 */
@Service
public class AiTutorService {
    static final int MAX_DOCUMENTS = 50;
    static final int MAX_HISTORY = 10;
    static final String AI_GENERATED_LABEL = "AI-generated, not official lesson content";

    private final AiServiceClient client;
    private final AiSettingsRepository settingsRepo;
    private final RateLimiter rateLimiter;
    private final AiConversationRepository conversations;
    private final AiMessageRepository messages;
    private final CurriculumAccess access;
    private final GrammarTopicRepository grammar;
    private final ExerciseRepository exercises;
    private final ExerciseAttemptRepository exerciseAttempts;
    private final VocabularyService vocabulary;
    private final UserService users;
    private final LanguageRepository languages;
    private final LearningLevelRepository levels;
    private final LessonRepository lessons;
    private final JdbcTemplate jdbc;
    private final TransactionTemplate tx;
    private final TransactionTemplate readTx;

    public AiTutorService(AiServiceClient client, AiSettingsRepository settingsRepo, RateLimiter rateLimiter,
                          AiConversationRepository conversations, AiMessageRepository messages,
                          CurriculumAccess access, GrammarTopicRepository grammar, ExerciseRepository exercises,
                          ExerciseAttemptRepository exerciseAttempts, VocabularyService vocabulary,
                          UserService users, LanguageRepository languages, LearningLevelRepository levels,
                          LessonRepository lessons, JdbcTemplate jdbc, PlatformTransactionManager tm) {
        this.client = client;
        this.settingsRepo = settingsRepo;
        this.rateLimiter = rateLimiter;
        this.conversations = conversations;
        this.messages = messages;
        this.access = access;
        this.grammar = grammar;
        this.exercises = exercises;
        this.exerciseAttempts = exerciseAttempts;
        this.vocabulary = vocabulary;
        this.users = users;
        this.languages = languages;
        this.levels = levels;
        this.lessons = lessons;
        this.jdbc = jdbc;
        this.tx = new TransactionTemplate(tm);
        this.readTx = new TransactionTemplate(tm);
        this.readTx.setReadOnly(true);
    }

    private static boolean featureAllowed(AiSettings s, TutorIntent intent) {
        return switch (intent) {
            case TRANSLATE -> s.isFeatureTranslate();
            case CORRECT_WRITING -> s.isFeatureCorrectWriting();
            case EXAMPLES -> s.isFeatureExamples();
            default -> s.isFeatureExplain();
        };
    }

    private record Prepared(UpstreamRequest request, Long lessonId, Map<String, SourceDto> sourceIndex) {}

    public TutorResponse ask(Long userId, TutorRequest req) {
        TutorIntent intent = req.intent() == null ? TutorIntent.ASK : req.intent();
        AiSettings settings = settingsRepo.get();
        if (!settings.isEnabled()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_UNAVAILABLE",
                    "The AI Tutor has been turned off by an administrator.");
        }
        if (!featureAllowed(settings, intent)) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_UNAVAILABLE",
                    "This AI Tutor feature (" + intent + ") is currently turned off by an administrator.");
        }
        if (!rateLimiter.tryAcquire("ai:" + userId, settings.getRateLimitPerMinute(), Duration.ofMinutes(1))) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "RATE_LIMITED",
                    "You've reached the AI Tutor limit of " + settings.getRateLimitPerMinute()
                            + " questions per minute. Please wait a moment.");
        }

        Prepared prepared = readTx.execute(st -> prepare(userId, req, intent));
        long started = System.nanoTime();
        UpstreamResponse res;
        try {
            res = client.answer(prepared.request());
        } catch (AiServiceClient.AiUnavailableException e) {
            recordUsage(userId, prepared.lessonId(), req.conversationId(), intent, null, null, false, e.reason(), started);
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "AI_UNAVAILABLE",
                    "The AI Tutor is unavailable right now (" + e.getMessage()
                            + "). Your lesson content is still available — please try again later.");
        }
        UpstreamResponse answer = res;
        TutorResponse out = tx.execute(st -> persist(userId, req, prepared, answer));
        recordUsage(userId, prepared.lessonId(), out.conversationId(), intent, answer.provider(), answer.model(), true,
                null, started);
        return out;
    }

    private Prepared prepare(Long userId, TutorRequest req, TutorIntent intent) {
        User u = users.require(userId);
        AiConversation conv = req.conversationId() == null ? null
                : conversations.findByIdAndUserId(req.conversationId(), userId)
                .orElseThrow(() -> ApiException.notFound("Conversation"));
        Long lessonId = req.lessonId() != null ? req.lessonId() : conv == null ? null : conv.getLessonId();

        String language = null, level = null, course = null;
        UpstreamLesson lessonRef = null;
        List<UpstreamDocument> docs = new ArrayList<>();
        Map<String, SourceDto> index = new HashMap<>();
        if (lessonId != null) {
            CurriculumAccess.LessonContext lc = access.requireVisibleLesson(lessonId);
            access.requireUnlocked(userId, lc.lesson());
            Lesson l = lc.lesson();
            language = lc.language().getName();
            level = lc.level().getName();
            course = lc.course().getTitle();
            lessonRef = new UpstreamLesson(l.getId(), l.getTitle(), l.getSkill().name());
            for (LessonSection s : l.getSections().stream().sorted(Comparator.comparingInt(LessonSection::getOrderIndex)).toList()) {
                add(docs, index, "SECTION", s.getId(), s.getTitle(), LessonDocuments.sectionText(s));
            }
            for (GrammarTopic g : grammar.findAllById(l.getGrammarTopicIds())) {
                if (g.getStatus() == ContentStatus.PUBLISHED) {
                    add(docs, index, "GRAMMAR", g.getId(), g.getTitle(), LessonDocuments.grammarText(g));
                }
            }
            vocabulary.toDtos(userId, l.getVocabularyIds()).forEach(v ->
                    add(docs, index, "VOCABULARY", v.id(), v.term() + " — " + v.meaning(), LessonDocuments.vocabularyText(v)));
        } else {
            Long langId = u.getProfile().getCurrentLanguageId();
            if (langId != null) language = languages.findById(langId).map(x -> x.getName()).orElse(null);
            Long levelId = u.getProfile().getCurrentLevelId();
            if (levelId != null) level = levels.findById(levelId).map(x -> x.getName()).orElse(null);
        }

        List<UpstreamDocument> ordered = LessonDocuments.prioritise(docs, req.selectedText(), MAX_DOCUMENTS);
        if (req.questionId() != null) {
            // Only after the learner has answered it, so the tutor never becomes an answer key.
            Exercise e = exercises.findById(req.questionId()).filter(x -> x.getStatus() == ContentStatus.PUBLISHED)
                    .orElseThrow(() -> ApiException.notFound("Question"));
            if (!exerciseAttempts.existsByUserIdAndExerciseId(userId, e.getId())) {
                throw ApiException.badRequest("You can ask about a question after you have answered it");
            }
            AnswerScorer.Scored key = AnswerScorer.score(e, null);
            String text = "Question (" + e.getType() + ", topic: " + e.getTopic() + "): " + e.getPrompt()
                    + (e.getPassage() != null ? "\nPassage: " + e.getPassage() : "")
                    + "\nCorrect answer: " + key.correctAnswer()
                    + "\nExplanation: " + e.getExplanation();
            long docId = -e.getId(); // negative ids keep question docs distinct from section ids
            UpstreamDocument qd = new UpstreamDocument("SECTION", docId, "Practice question", text);
            index.put("SECTION:" + docId, new SourceDto("SECTION", e.getId(), "Practice question"));
            List<UpstreamDocument> withQ = new ArrayList<>();
            withQ.add(qd);
            withQ.addAll(ordered);
            ordered = withQ.size() > MAX_DOCUMENTS ? withQ.subList(0, MAX_DOCUMENTS) : withQ;
        }

        List<UpstreamTurn> history = new ArrayList<>();
        if (conv != null) {
            List<AiMessage> prior = messages.findByConversationIdOrderByIdAsc(conv.getId());
            prior.stream().skip(Math.max(0, prior.size() - MAX_HISTORY))
                    .forEach(m -> history.add(new UpstreamTurn(m.getRole(), truncate(m.getContent(), 8000))));
        }
        UpstreamRequest up = new UpstreamRequest(new UpstreamUser(u.getId(), u.getProfile().getDisplayName()),
                language == null ? "Korean" : language, level, course, lessonRef, blankToNull(req.selectedText()),
                req.question().trim(), intent.name(), blankToNull(req.learnerAnswer()), history, ordered);
        return new Prepared(up, lessonId, index);
    }

    private static void add(List<UpstreamDocument> docs, Map<String, SourceDto> index, String type, Long id,
                            String title, String text) {
        if (text == null || text.isBlank()) return;
        String t = truncate(title, 300);
        docs.add(new UpstreamDocument(type, id, t, truncate(text, 20000)));
        index.put(type + ":" + id, new SourceDto(type, id, t));
    }

    private TutorResponse persist(Long userId, TutorRequest req, Prepared p, UpstreamResponse res) {
        AiConversation conv = req.conversationId() == null
                ? conversations.save(new AiConversation(userId, p.lessonId(), truncate(req.question().trim(), 120)))
                : conversations.findByIdAndUserId(req.conversationId(), userId).orElseThrow();
        conv.touch();
        AiMessage user = messages.save(new AiMessage(conv.getId(), "USER", req.question().trim()));
        StringBuilder content = new StringBuilder();
        if (res.lessonBased() != null) content.append(res.lessonBased());
        if (res.aiGenerated() != null && !res.aiGenerated().isBlank()) {
            content.append("\n\n").append(AI_GENERATED_LABEL).append(":\n").append(res.aiGenerated());
        }
        if (res.practiceQuestion() != null && !res.practiceQuestion().isBlank()) {
            content.append("\n\nPractice: ").append(res.practiceQuestion());
        }
        List<SourceDto> sources = res.sourceIds() == null ? List.of() : res.sourceIds().stream()
                .map(s -> p.sourceIndex().get(s.type() + ":" + s.id())).filter(Objects::nonNull).distinct()
                .collect(Collectors.toList());
        AiMessage reply = new AiMessage(conv.getId(), "ASSISTANT", content.toString().trim());
        reply.setAnswer(res.lessonBased(), blankToNull(res.aiGenerated()), blankToNull(res.practiceQuestion()),
                sources, res.provider(), res.devAdapter());
        reply = messages.save(reply);
        return new TutorResponse(conv.getId(), AiMessageDto.of(user), AiMessageDto.of(reply));
    }

    private void recordUsage(Long userId, Long lessonId, Long conversationId, TutorIntent intent, String provider,
                             String model, boolean success, String error, long startedNanos) {
        int latency = (int) Duration.ofNanos(System.nanoTime() - startedNanos).toMillis();
        jdbc.update("""
                INSERT INTO ai_usage (user_id, lesson_id, conversation_id, intent, provider, model, success, error_code, latency_ms)
                VALUES (?,?,?,?,?,?,?,?,?)""", userId, lessonId, conversationId, intent.name(), provider, model, success,
                error, latency);
    }

    @Transactional(readOnly = true)
    public List<ConversationSummaryDto> conversations(Long userId) {
        return conversations.findByUserIdOrderByUpdatedAtDesc(userId).stream().map(c -> new ConversationSummaryDto(
                c.getId(), c.getTitle(), c.getLessonId(),
                c.getLessonId() == null ? null : lessons.findById(c.getLessonId()).map(Lesson::getTitle).orElse(null),
                c.getUpdatedAt(), messages.countByConversationId(c.getId()))).toList();
    }

    @Transactional(readOnly = true)
    public ConversationDto conversation(Long userId, Long id) {
        AiConversation c = conversations.findByIdAndUserId(id, userId)
                .orElseThrow(() -> ApiException.notFound("Conversation"));
        return new ConversationDto(c.getId(), c.getTitle(), c.getLessonId(),
                messages.findByConversationIdOrderByIdAsc(c.getId()).stream().map(AiMessageDto::of).toList());
    }

    public AiStatusDto status() {
        AiSettings s = settingsRepo.get();
        return client.health()
                .map(h -> new AiStatusDto(h.provider(), h.model(), h.devAdapter(), s.isEnabled()))
                .orElseGet(() -> new AiStatusDto(s.getProvider(), s.getModel(), false, false));
    }

    private static String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max);
    }

    private static String blankToNull(String s) {
        return s == null || s.isBlank() ? null : s;
    }
}
