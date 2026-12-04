package dev.reanhamkke.notification;

import dev.reanhamkke.auth.JwtProperties;
import dev.reanhamkke.practice.QuizAttemptSummaryDto;
import dev.reanhamkke.progress.ProgressDtos.DailyGoal;
import dev.reanhamkke.progress.ProgressDtos.DashboardDto;
import org.junit.jupiter.api.Test;

import java.time.Duration;
import java.time.Instant;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ReminderItemsTest {

    private static DashboardDto dashboard(long due, int goal, int today, List<QuizAttemptSummaryDto> quizzes) {
        return new DashboardDto("Learner", 3, 10, null, null, null, new DailyGoal(goal, today), List.of(), List.of(),
                0, 0, due, quizzes, null);
    }

    private static QuizAttemptSummaryDto attempt(long id, long quizId, int score, boolean passed) {
        return new QuizAttemptSummaryDto(id, quizId, null, "Quiz " + quizId, score, passed, 70, Instant.now());
    }

    @Test
    void nothingWaitingMeansNoEmail() {
        assertThat(ReminderService.itemsFor(dashboard(0, 15, 20, List.of()))).isEmpty();
    }

    @Test
    void dueWordsGoalAndFailedQuizAreListed() {
        var items = ReminderService.itemsFor(dashboard(12, 15, 5, List.of(attempt(1, 7, 60, false))));
        assertThat(items).extracting(ReminderService.Item::path).containsExactly("/vocabulary", "/learning-paths", "/quizzes/7");
        assertThat(items.get(0).title()).isEqualTo("12 words to review");
        assertThat(items.get(1).title()).isEqualTo("10 minutes left on today's goal");
        assertThat(items.get(2).cta()).isEqualTo("Retry quiz");
    }

    @Test
    void aFailedQuizThatWasLaterPassedIsNotListed() {
        // recentQuizResults is newest first: the pass (id 2) came after the fail (id 1).
        var items = ReminderService.itemsFor(dashboard(0, 15, 15,
                List.of(attempt(2, 7, 90, true), attempt(1, 7, 60, false))));
        assertThat(items).isEmpty();
    }

    @Test
    void emailTemplateEscapesUserTextAndRendersEveryItem() throws Exception {
        var items = ReminderService.itemsFor(dashboard(2, 15, 10, List.of(attempt(1, 7, 60, false))));
        var r = ReminderEmailTemplate.render(new ReminderEmailTemplate.Model("<b>Sora</b>", "sora@example.com", 12, items,
                "http://localhost:3000", "http://localhost:3000/unsubscribe?token=1.x", "cid:reanhamkke-logo"));
        assertThat(r.html()).contains("src=\"cid:reanhamkke-logo\"");
        assertThat(r.html()).contains("&lt;b&gt;Sora&lt;/b&gt;").doesNotContain("<b>Sora</b>");
        assertThat(r.html()).contains("2 words to review", "5 minutes left on today", "Retry quiz", "12-day streak", "Unsubscribe");
        assertThat(r.text()).contains("Unsubscribe: http://localhost:3000/unsubscribe?token=1.x");
        // Writes a preview of the email for humans to look at: $TMPDIR/reanhamkke-email-preview.html
        var out = java.nio.file.Path.of(System.getProperty("java.io.tmpdir"), "reanhamkke-email-preview.html");
        java.nio.file.Files.writeString(out, ReminderEmailTemplate.render(new ReminderEmailTemplate.Model("Uy Chakriya",
                "uychakriya002@gmail.com", 12, items, "http://localhost:3000", "http://localhost:3000/unsubscribe?token=preview",
                "data:image/png;base64," + java.util.Base64.getEncoder().encodeToString(
                        getClass().getResourceAsStream("/email/logo.png").readAllBytes()))).html());
    }

    @Test
    void unsubscribeTokensRoundTripAndRejectTampering() {
        var t = new UnsubscribeTokens(new JwtProperties("test-secret-0123456789-0123456789-abcdef", Duration.ofMinutes(15), Duration.ofDays(30)));
        String token = t.create(42);
        assertThat(t.verify(token)).contains(42L);
        assertThat(t.verify("43" + token.substring(2))).isEmpty();
        assertThat(t.verify("garbage")).isEmpty();
    }
}
