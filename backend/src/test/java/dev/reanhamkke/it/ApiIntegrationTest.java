package dev.reanhamkke.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.reanhamkke.common.ContentStatus;
import dev.reanhamkke.curriculum.Lesson;
import dev.reanhamkke.curriculum.LessonRepository;
import dev.reanhamkke.practice.*;
import dev.reanhamkke.seed.DemoAnswers;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.util.*;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class ApiIntegrationTest {
    private static final String API = "/api/v1";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired LessonRepository lessons;
    @Autowired ExerciseRepository exercises;
    @Autowired QuizRepository quizzes;
    @Autowired org.springframework.jdbc.core.JdbcTemplate jdbc;

    // ---------- helpers ----------

    private JsonNode json(ResultActions r) throws Exception {
        return om.readTree(r.andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8));
    }

    private ResultActions post(String path, Object body, String token) throws Exception {
        var req = org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post(API + path)
                .contentType(MediaType.APPLICATION_JSON).content(om.writeValueAsString(body));
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private ResultActions getAs(String path, String token) throws Exception {
        var req = get(API + path);
        if (token != null) req.header("Authorization", "Bearer " + token);
        return mvc.perform(req);
    }

    private JsonNode register() throws Exception {
        String email = "it-" + UUID.randomUUID() + "@example.com";
        return json(post("/auth/register", Map.of("email", email, "password", "Password123!", "displayName", "IT User"), null)
                .andExpect(status().isCreated()));
    }

    private String login(String email, String password) throws Exception {
        return json(post("/auth/login", Map.of("email", email, "password", password), null)
                .andExpect(status().isOk())).get("accessToken").asText();
    }

    private Lesson lessonByTitle(String title) {
        return lessons.findAll().stream().filter(l -> l.getTitle().equals(title)).findFirst().orElseThrow();
    }

    private List<Map<String, Object>> answers(List<Exercise> qs, boolean correct) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (Exercise e : qs) {
            Map<String, Object> m = om.convertValue(DemoAnswers.answer(e, correct), Map.class);
            m.values().removeIf(Objects::isNull);
            m.put("questionId", e.getId());
            out.add(m);
        }
        return out;
    }

    // ---------- auth ----------

    @Test
    void registerLoginRefreshRotateAndLogout() throws Exception {
        JsonNode reg = register();
        String email = reg.at("/user/email").asText();
        assertThat(reg.get("accessToken").asText()).isNotBlank();
        assertThat(reg.get("expiresIn").asInt()).isEqualTo(900);
        assertThat(reg.at("/user/roles/0").asText()).isEqualTo("USER");
        assertThat(reg.at("/user/currentLanguageCode").asText()).isEqualTo("ko");

        post("/auth/register", Map.of("email", email.toUpperCase(), "password", "Password123!", "displayName", "Dup"), null)
                .andExpect(status().isConflict()).andExpect(jsonPath("$.error").value("EMAIL_TAKEN"));
        post("/auth/login", Map.of("email", email, "password", "wrong-password"), null)
                .andExpect(status().isUnauthorized()).andExpect(jsonPath("$.error").value("INVALID_CREDENTIALS"));
        post("/auth/register", Map.of("email", "not-an-email", "password", "short", "displayName", ""), null)
                .andExpect(status().isBadRequest()).andExpect(jsonPath("$.fieldErrors").isArray());

        JsonNode login = json(post("/auth/login", Map.of("email", email, "password", "Password123!"), null)
                .andExpect(status().isOk()));
        String refresh1 = login.get("refreshToken").asText();

        JsonNode refreshed = json(post("/auth/refresh", Map.of("refreshToken", refresh1), null).andExpect(status().isOk()));
        String refresh2 = refreshed.get("refreshToken").asText();
        assertThat(refresh2).isNotEqualTo(refresh1);
        getAs("/users/me", refreshed.get("accessToken").asText()).andExpect(status().isOk())
                .andExpect(jsonPath("$.email").value(email));

        // the rotated token can't be reused (and reuse revokes the family)
        post("/auth/refresh", Map.of("refreshToken", refresh1), null).andExpect(status().isUnauthorized());
        post("/auth/refresh", Map.of("refreshToken", refresh2), null).andExpect(status().isUnauthorized());

        String refresh3 = json(post("/auth/login", Map.of("email", email, "password", "Password123!"), null)).get("refreshToken").asText();
        post("/auth/logout", Map.of("refreshToken", refresh3), null).andExpect(status().isNoContent());
        post("/auth/refresh", Map.of("refreshToken", refresh3), null).andExpect(status().isUnauthorized());
    }

    @Test
    void unauthenticatedRequestsGet401AndLanguagesArePublic() throws Exception {
        getAs("/users/me", null).andExpect(status().isUnauthorized()).andExpect(jsonPath("$.error").value("UNAUTHORIZED"));
        getAs("/languages", null).andExpect(status().isOk()).andExpect(jsonPath("$[0].code").value("ko"))
                .andExpect(jsonPath("$[0].levels.length()").value(3));
    }

    // ---------- authorization ----------

    @Test
    void learnerCannotAccessAdminButAdminCan() throws Exception {
        String learner = login("learner@reanhamkke.dev", "Learner123!");
        getAs("/admin/dashboard", learner).andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("FORBIDDEN"));
        getAs("/admin/lessons", learner).andExpect(status().isForbidden());
        post("/admin/lessons/1/publish", Map.of(), learner).andExpect(status().isForbidden());

        String admin = login("admin@reanhamkke.dev", "Admin123!");
        getAs("/admin/dashboard", admin).andExpect(status().isOk()).andExpect(jsonPath("$.lessonsDraft").value(2));
        getAs("/admin/lessons?status=DRAFT", admin).andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2));
    }

    @Test
    void deactivatedUserCannotLogIn() throws Exception {
        JsonNode reg = register();
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        mvc.perform(patch(API + "/admin/users/" + reg.at("/user/id").asLong() + "/active")
                        .header("Authorization", "Bearer " + admin).contentType(MediaType.APPLICATION_JSON)
                        .content("{\"active\":false}"))
                .andExpect(status().isOk()).andExpect(jsonPath("$.active").value(false));
        post("/auth/login", Map.of("email", reg.at("/user/email").asText(), "password", "Password123!"), null)
                .andExpect(status().isForbidden()).andExpect(jsonPath("$.error").value("ACCOUNT_DISABLED"));
        post("/auth/refresh", Map.of("refreshToken", reg.get("refreshToken").asText()), null)
                .andExpect(status().isUnauthorized());
    }

    // ---------- content visibility and locking ----------

    @Test
    void learnerNeverSeesDraftLessons() throws Exception {
        String token = register().get("accessToken").asText();
        Lesson draft = lessonByTitle("Shopping");
        assertThat(draft.getStatus()).isEqualTo(ContentStatus.DRAFT);
        String paths = getAs("/learning-paths?language=ko", token).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(paths).contains("Asking for Directions").doesNotContain("\"Shopping\"").doesNotContain("Daily Conversations");
        getAs("/lessons/" + draft.getId(), token).andExpect(status().isNotFound());
        getAs("/lessons/" + draft.getId() + "/exercises", token).andExpect(status().isNotFound());
    }

    @Test
    void lockedLessonReturns423WithPrerequisites() throws Exception {
        String token = register().get("accessToken").asText();
        Lesson eunNeun = lessonByTitle("은/는 — Topic and contrast particles");
        getAs("/lessons/" + eunNeun.getId(), token).andExpect(status().isLocked())
                .andExpect(jsonPath("$.error").value("LESSON_LOCKED"))
                .andExpect(jsonPath("$.prerequisites[0].title").value("Korean Sentence Structure"));
        getAs("/lessons/" + eunNeun.getId() + "/exercises", token).andExpect(status().isLocked());

        // completing the first lesson unlocks the second one
        Lesson hangul = lessonByTitle("Introduction to Hangul");
        Lesson pronunciation = lessonByTitle("Korean Pronunciation");
        getAs("/lessons/" + pronunciation.getId(), token).andExpect(status().isLocked());
        JsonNode done = json(post("/lessons/" + hangul.getId() + "/complete", Map.of("minutesSpent", 12), token)
                .andExpect(status().isOk()));
        assertThat(done.get("unlockedLessonIds").get(0).asLong()).isEqualTo(pronunciation.getId());
        assertThat(done.get("nextLessonId").asLong()).isEqualTo(pronunciation.getId());
        assertThat(done.get("courseProgressPercent").asInt()).isEqualTo(25);
        getAs("/lessons/" + pronunciation.getId(), token).andExpect(status().isOk())
                .andExpect(jsonPath("$.state").value("AVAILABLE"));
    }

    // ---------- scoring ----------

    @Test
    void quizHidesAnswerKeysAndIsScoredServerSide() throws Exception {
        String token = register().get("accessToken").asText();
        Quiz quiz = quizzes.findAll().stream().filter(q -> q.getTitle().startsWith("Korean Foundations")).findFirst().orElseThrow();
        List<Long> questionIds = jdbc.queryForList(
                "SELECT exercise_id FROM quiz_questions WHERE quiz_id = ? ORDER BY order_index", Long.class, quiz.getId());

        String body = getAs("/quizzes/" + quiz.getId(), token).andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString(java.nio.charset.StandardCharsets.UTF_8);
        assertThat(body).doesNotContain("\"correct\"", "matchKey", "orderPosition", "acceptedAnswers", "explanation",
                "감사함니다");
        JsonNode q = om.readTree(body);
        assertThat(q.get("questions").size()).isEqualTo(questionIds.size());

        List<Exercise> qs = questionIds.stream().map(id -> exercises.findById(id).orElseThrow()).toList();
        assertThat(qs).extracting(Exercise::getType).contains(QuestionType.MATCHING, QuestionType.READING,
                QuestionType.SENTENCE_ORDERING, QuestionType.FILL_IN_BLANK);

        JsonNode perfect = json(post("/quizzes/" + quiz.getId() + "/submit",
                Map.of("answers", answers(qs, true), "durationSeconds", 120), token).andExpect(status().isOk()));
        assertThat(perfect.get("score").asInt()).isEqualTo(100);
        assertThat(perfect.get("passed").asBoolean()).isTrue();
        assertThat(perfect.get("weakTopics").size()).isZero();
        assertThat(perfect.get("recommendation").isNull()).isTrue();

        // a client-sent "score" is ignored: only the answers matter
        Map<String, Object> cheat = new HashMap<>(Map.of("answers", answers(qs, false), "durationSeconds", 60));
        cheat.put("score", 100);
        JsonNode failed = json(post("/quizzes/" + quiz.getId() + "/submit", cheat, token).andExpect(status().isOk()));
        assertThat(failed.get("score").asInt()).isZero();
        assertThat(failed.get("passed").asBoolean()).isFalse();
        assertThat(failed.get("weakTopics").size()).isPositive();
        assertThat(failed.at("/recommendation/lessonId").asLong()).isPositive();
        assertThat(failed.at("/results/0/correctAnswer").asText()).isNotBlank();

        JsonNode attempts = json(getAs("/users/me/quiz-attempts", token).andExpect(status().isOk()));
        assertThat(attempts.size()).isEqualTo(2);
        assertThat(attempts.get(0).get("score").asInt()).isZero(); // newest first
    }

    @Test
    void lessonPracticeIsScoredAndFeedsTheDashboard() throws Exception {
        String token = register().get("accessToken").asText();
        Lesson hangul = lessonByTitle("Introduction to Hangul");
        List<Exercise> qs = exercises.findByLessonIdAndStatusOrderByOrderIndexAscIdAsc(hangul.getId(), ContentStatus.PUBLISHED);
        List<Map<String, Object>> a = answers(qs, true);
        a.set(0, answers(List.of(qs.get(0)), false).get(0));
        JsonNode r = json(post("/lessons/" + hangul.getId() + "/exercises/submit", Map.of("answers", a, "durationSeconds", 90), token)
                .andExpect(status().isOk()));
        assertThat(r.get("kind").asText()).isEqualTo("LESSON_PRACTICE");
        assertThat(r.get("score").asInt()).isEqualTo(92); // 11 / 12
        assertThat(r.at("/weakTopics/0/topic").asText()).isEqualTo(qs.get(0).getTopic());

        JsonNode dash = json(getAs("/users/me/dashboard", token).andExpect(status().isOk()));
        assertThat(dash.get("xp").asInt()).isEqualTo(11);
        assertThat(dash.get("streakDays").asInt()).isEqualTo(1);
        assertThat(dash.at("/recentQuizResults/0/score").asInt()).isEqualTo(92);
        assertThat(dash.at("/continueLearning/lessonId").asLong()).isEqualTo(hangul.getId());
    }

    @Test
    void seededLearnerDashboardIsPopulated() throws Exception {
        String token = login("learner@reanhamkke.dev", "Learner123!");
        JsonNode d = json(getAs("/users/me/dashboard", token).andExpect(status().isOk()));
        assertThat(d.get("streakDays").asInt()).isEqualTo(12);
        assertThat(d.get("vocabularyDue").asInt()).isEqualTo(12);
        assertThat(d.get("weeklyLearningTime").size()).isEqualTo(7);
        assertThat(d.at("/continueLearning/lessonTitle").asText()).startsWith("은/는");
        assertThat(d.get("recentQuizResults")).extracting(JsonNode::toString).hasSize(3);
        assertThat(d.at("/recentQuizResults/0/score").asInt()).isEqualTo(60);
        assertThat(d.at("/recommendedNext/type").asText()).isEqualTo("REVISE");
        assertThat(d.at("/recommendedNext/weakTopic").asText()).isEqualTo("sentence order");
    }

    @Test
    void aiTutorReturns503WhenTheServiceIsDown() throws Exception {
        String token = login("learner@reanhamkke.dev", "Learner123!");
        Lesson eunNeun = lessonByTitle("은/는 — Topic and contrast particles");
        post("/ai/tutor/messages", Map.of("lessonId", eunNeun.getId(), "question", "Why 는?", "intent", "EXPLAIN"), token)
                .andExpect(status().isServiceUnavailable()).andExpect(jsonPath("$.error").value("AI_UNAVAILABLE"));
        getAs("/ai/conversations", token).andExpect(status().isOk()).andExpect(jsonPath("$.length()").value(0));
    }
}
