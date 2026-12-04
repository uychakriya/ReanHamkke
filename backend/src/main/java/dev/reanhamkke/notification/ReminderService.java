package dev.reanhamkke.notification;

import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.practice.QuizAttemptSummaryDto;
import dev.reanhamkke.progress.ProgressDtos.DashboardDto;
import dev.reanhamkke.progress.ProgressService;
import dev.reanhamkke.user.User;
import dev.reanhamkke.user.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.ZoneId;
import java.util.*;

/**
 * Daily reminder emails, built from the same stored data as the learner dashboard.
 * Each active learner with email reminders on gets at most one email per day, and only when something is waiting.
 */
@Service
public class ReminderService {
    private static final Logger log = LoggerFactory.getLogger(ReminderService.class);
    static final String KIND_DAILY = "DAILY_REMINDER";
    /** The website logo, attached inside each email and shown in its header (see ReminderEmailTemplate). */
    static final String LOGO_CID = "reanhamkke-logo";
    private static final org.springframework.core.io.Resource LOGO =
            new org.springframework.core.io.ClassPathResource("email/logo.png");

    /** One thing waiting for the learner. {@code mark} is a short Korean label shown in the email's icon tile. */
    public record Item(String mark, String title, String detail, String cta, String path) {}
    public record RunResult(int checked, int sent, int skipped, int failed) {}

    private final UserRepository users;
    private final ProgressService progress;
    private final EmailSender email;
    private final UnsubscribeTokens unsubscribe;
    private final JdbcTemplate jdbc;
    private final String frontendBaseUrl;
    private final ZoneId zone;

    public ReminderService(UserRepository users, ProgressService progress, EmailSender email,
                           UnsubscribeTokens unsubscribe, JdbcTemplate jdbc,
                           @Value("${app.frontend-base-url}") String frontendBaseUrl,
                           @Value("${app.reminders.zone:Asia/Phnom_Penh}") String zone) {
        this.users = users;
        this.progress = progress;
        this.email = email;
        this.unsubscribe = unsubscribe;
        this.jdbc = jdbc;
        this.frontendBaseUrl = frontendBaseUrl.replaceAll("/+$", "");
        this.zone = ZoneId.of(zone);
    }

    /** Runs on the configured schedule (default every day at 19:00 in app.reminders.zone). */
    @Scheduled(cron = "${app.reminders.cron:0 0 19 * * *}", zone = "${app.reminders.zone:Asia/Phnom_Penh}")
    public void scheduledRun() {
        if (!email.isConfigured()) {
            log.info("Daily reminder emails skipped: SMTP is not configured (MAIL_HOST / MAIL_FROM).");
            return;
        }
        RunResult r = runNow();
        log.info("Daily reminder emails: checked {}, sent {}, skipped {}, failed {}", r.checked(), r.sent(), r.skipped(), r.failed());
    }

    /** Sends today's reminders now. Safe to call repeatedly: each person still gets at most one per day. */
    public RunResult runNow() {
        requireConfigured();
        LocalDate today = LocalDate.now(zone);
        int checked = 0, sent = 0, skipped = 0, failed = 0;
        for (User u : users.findAll()) {
            if (!u.isActive() || u.getProfile() == null || !u.getProfile().isEmailNotificationsEnabled()) continue;
            checked++;
            DashboardDto d = progress.dashboard(u.getId());
            List<Item> items = itemsFor(d);
            if (items.isEmpty() || !claim(u.getId(), today)) {
                skipped++;
                continue;
            }
            try {
                sendDigest(u, d, items);
                sent++;
            } catch (RuntimeException e) {
                release(u.getId(), today); // allow a retry later today
                failed++;
                log.warn("Reminder email failed for user id {}: {}", u.getId(), e.getMessage());
            }
        }
        return new RunResult(checked, sent, skipped, failed);
    }

    /**
     * Sends today's reminder to one learner now (same rules: email reminders on, something waiting,
     * at most one per day). Used by admins to send to a single person.
     */
    public RunResult runFor(Long userId) {
        requireConfigured();
        User u = users.findById(userId).orElseThrow(() -> ApiException.notFound("User"));
        if (!u.isActive() || !u.getProfile().isEmailNotificationsEnabled()) return new RunResult(1, 0, 1, 0);
        DashboardDto d = progress.dashboard(u.getId());
        List<Item> items = itemsFor(d);
        LocalDate today = LocalDate.now(zone);
        if (items.isEmpty() || !claim(u.getId(), today)) return new RunResult(1, 0, 1, 0);
        try {
            sendDigest(u, d, items);
            return new RunResult(1, 1, 0, 0);
        } catch (RuntimeException e) {
            release(u.getId(), today);
            throw e;
        }
    }

    /** What's waiting for this learner, from their dashboard data. Empty = nothing to remind about. */
    static List<Item> itemsFor(DashboardDto d) {
        List<Item> items = new ArrayList<>();
        if (d.vocabularyDue() > 0) {
            long n = d.vocabularyDue();
            items.add(new Item("어휘", n + (n == 1 ? " word to review" : " words to review"),
                    "A quick review now keeps " + (n == 1 ? "it" : "them") + " in memory.", "Review words", "/vocabulary"));
        }
        int left = d.dailyGoal().goalMinutes() - d.dailyGoal().minutesToday();
        if (left > 0) {
            boolean hasLesson = d.continueLearning() != null;
            items.add(new Item("목표", left + (left == 1 ? " minute" : " minutes") + " left on today's goal",
                    hasLesson ? "Pick up “" + d.continueLearning().lessonTitle() + "”." : "Any lesson or review counts.",
                    hasLesson ? "Continue lesson" : "Choose a lesson",
                    hasLesson ? "/lessons/" + d.continueLearning().lessonId() : "/learning-paths"));
        }
        // Newest attempt per quiz/lesson practice; remind only if that newest attempt failed.
        Map<String, QuizAttemptSummaryDto> newest = new LinkedHashMap<>();
        for (QuizAttemptSummaryDto a : d.recentQuizResults()) {
            newest.putIfAbsent(a.quizId() != null ? "q" + a.quizId() : "l" + a.lessonId(), a);
        }
        newest.values().stream().filter(a -> !a.passed()).findFirst().ifPresent(a -> items.add(new Item("퀴즈",
                "Retry “" + a.title() + "”",
                "You scored " + a.score() + "%. The pass mark is " + a.passMark() + "%.", "Retry quiz",
                a.quizId() != null ? "/quizzes/" + a.quizId() : "/lessons/" + a.lessonId() + "/practice")));
        return items;
    }

    /** Sends a test email to the given admin (their own address), whether or not reminders are waiting. */
    public String sendTest(User admin) {
        requireConfigured();
        DashboardDto d = progress.dashboard(admin.getId());
        List<Item> items = itemsFor(d);
        if (items.isEmpty()) {
            items = List.of(new Item("확인", "Email reminders are working",
                    "Nothing is waiting for you right now, so this is just a test.", "Open dashboard", "/dashboard"));
        }
        ReminderEmailTemplate.Rendered r = render(admin, d, items);
        email.send(admin.getEmail(), "ReanHamkke test email: reminders are working", r.text(), r.html(),
                Map.of(LOGO_CID, LOGO));
        return admin.getEmail();
    }

    private void sendDigest(User u, DashboardDto d, List<Item> items) {
        ReminderEmailTemplate.Rendered r = render(u, d, items);
        email.send(u.getEmail(), ReminderEmailTemplate.subject(items), r.text(), r.html(), Map.of(LOGO_CID, LOGO));
    }

    private ReminderEmailTemplate.Rendered render(User u, DashboardDto d, List<Item> items) {
        return ReminderEmailTemplate.render(new ReminderEmailTemplate.Model(
                u.getProfile().getDisplayName(), u.getEmail(), d.streakDays(), items, frontendBaseUrl,
                frontendBaseUrl + "/unsubscribe?token=" + unsubscribe.create(u.getId()), "cid:" + LOGO_CID));
    }

    private void requireConfigured() {
        if (!email.isConfigured()) {
            throw new ApiException(HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_NOT_CONFIGURED",
                    "Email sending isn't set up yet. Add the MAIL_* settings to the backend.");
        }
    }

    private boolean claim(Long userId, LocalDate day) {
        return jdbc.update("INSERT INTO email_notification_log (user_id, kind, sent_on) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                userId, KIND_DAILY, day) == 1;
    }

    private void release(Long userId, LocalDate day) {
        jdbc.update("DELETE FROM email_notification_log WHERE user_id = ? AND kind = ? AND sent_on = ?", userId, KIND_DAILY, day);
    }
}
