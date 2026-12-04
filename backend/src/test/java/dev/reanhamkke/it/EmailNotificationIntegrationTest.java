package dev.reanhamkke.it;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import dev.reanhamkke.notification.UnsubscribeTokens;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.ResultActions;

import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.Properties;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Reminder emails with SMTP "configured" but the actual sender mocked: nothing leaves the machine. */
@SpringBootTest(properties = {"spring.mail.host=smtp.test.invalid", "app.mail.from=reminders@reanhamkke.test"})
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class EmailNotificationIntegrationTest {
    private static final String API = "/api/v1";

    @Autowired MockMvc mvc;
    @Autowired ObjectMapper om;
    @Autowired UnsubscribeTokens tokens;
    @MockBean JavaMailSender mail;

    @BeforeEach
    void mailCreatesRealMessages() {
        reset(mail);
        when(mail.createMimeMessage()).thenAnswer(inv -> new MimeMessage(Session.getInstance(new Properties())));
    }

    private JsonNode json(ResultActions r) throws Exception {
        return om.readTree(r.andReturn().getResponse().getContentAsString(StandardCharsets.UTF_8));
    }

    private String login(String email, String password) throws Exception {
        return json(mvc.perform(post(API + "/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(om.writeValueAsString(Map.of("email", email, "password", password))))
                .andExpect(status().isOk())).get("accessToken").asText();
    }

    @Test
    void remindersAreSentOncePerDayAndHonourTheOptOut() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        String learner = login("learner@reanhamkke.dev", "Learner123!");

        mvc.perform(get(API + "/admin/notifications/email-status").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.configured").value(true));

        // The demo learner has words due and today's goal unmet, so they get exactly one email.
        JsonNode first = json(mvc.perform(post(API + "/admin/notifications/send-reminders").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()));
        assertThat(first.get("sent").asInt()).isGreaterThanOrEqualTo(1);
        assertThat(first.get("failed").asInt()).isZero();

        ArgumentCaptor<MimeMessage> sent = ArgumentCaptor.forClass(MimeMessage.class);
        verify(mail, atLeastOnce()).send(sent.capture());
        List<String> recipients = sent.getAllValues().stream()
                .map(m -> { try { return m.getAllRecipients()[0].toString(); } catch (Exception e) { return ""; } }).toList();
        assertThat(recipients).contains("learner@reanhamkke.dev");

        // Running again the same day sends nothing new.
        JsonNode second = json(mvc.perform(post(API + "/admin/notifications/send-reminders").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()));
        assertThat(second.get("sent").asInt()).isZero();

        // Learners can't trigger admin sends.
        mvc.perform(post(API + "/admin/notifications/send-reminders").header("Authorization", "Bearer " + learner))
                .andExpect(status().isForbidden());

        // Unsubscribe link (no login) turns email reminders off; a forged token is rejected.
        long learnerId = json(mvc.perform(get(API + "/users/me").header("Authorization", "Bearer " + learner))).get("id").asLong();
        mvc.perform(post(API + "/notifications/unsubscribe").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("token", learnerId + ".forged"))))
                .andExpect(status().isBadRequest());
        mvc.perform(post(API + "/notifications/unsubscribe").contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("token", tokens.create(learnerId)))))
                .andExpect(status().isNoContent());
        mvc.perform(get(API + "/users/me").header("Authorization", "Bearer " + learner))
                .andExpect(jsonPath("$.emailNotificationsEnabled").value(false));

        // And it can be switched back on from the profile.
        mvc.perform(put(API + "/users/me").header("Authorization", "Bearer " + learner).contentType(MediaType.APPLICATION_JSON)
                        .content(om.writeValueAsString(Map.of("displayName", "Uy Chakriya", "dailyGoalMinutes", 20,
                                "notificationsEnabled", true, "emailNotificationsEnabled", true))))
                .andExpect(status().isOk()).andExpect(jsonPath("$.emailNotificationsEnabled").value(true));
    }

    @Test
    void testEmailGoesToTheCallingAdmin() throws Exception {
        String admin = login("admin@reanhamkke.dev", "Admin123!");
        mvc.perform(post(API + "/admin/notifications/test-email").header("Authorization", "Bearer " + admin))
                .andExpect(status().isOk()).andExpect(jsonPath("$.sentTo").value("admin@reanhamkke.dev"));
        verify(mail).send(any(MimeMessage.class));
    }
}
