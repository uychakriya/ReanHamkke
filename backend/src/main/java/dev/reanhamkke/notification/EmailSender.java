package dev.reanhamkke.notification;

import dev.reanhamkke.common.ApiException;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.nio.charset.StandardCharsets;

/**
 * Sends email over SMTP (MAIL_HOST / MAIL_USERNAME / MAIL_PASSWORD / MAIL_FROM).
 * When SMTP isn't configured nothing is sent: the subject and recipient id are logged as [DEV] instead,
 * and {@link #isConfigured()} reports false so the admin UI can say so honestly.
 */
@Service
public class EmailSender {
    private static final Logger log = LoggerFactory.getLogger(EmailSender.class);

    private final JavaMailSender mail;
    private final String host;
    private final String from;
    private final String fromName;

    public EmailSender(JavaMailSender mail,
                       @Value("${spring.mail.host:}") String host,
                       @Value("${app.mail.from:}") String from,
                       @Value("${app.mail.from-name:ReanHamkke}") String fromName) {
        this.mail = mail;
        this.host = host == null ? "" : host.trim();
        this.from = from == null ? "" : from.trim();
        this.fromName = fromName;
    }

    public boolean isConfigured() {
        return !host.isEmpty() && !from.isEmpty();
    }

    public String from() {
        return from.isEmpty() ? null : from;
    }

    /**
     * Sends a text + HTML email. Returns true if it was sent, false if SMTP isn't configured (dev log only).
     * @throws ApiException 502 EMAIL_SEND_FAILED if the SMTP server rejected it.
     */
    public boolean send(String to, String subject, String text, String html) {
        return send(to, subject, text, html, java.util.Map.of());
    }

    /**
     * Same as {@link #send(String, String, String, String)}, plus inline images referenced from the HTML as
     * {@code src="cid:<key>"}. Inline images travel inside the email, so they show even when the app's server
     * isn't reachable from the reader's mail app (e.g. localhost during development).
     */
    public boolean send(String to, String subject, String text, String html,
                        java.util.Map<String, org.springframework.core.io.Resource> inlineImages) {
        if (!isConfigured()) {
            log.info("[DEV] Email not sent (SMTP not configured): subject \"{}\"", subject);
            return false;
        }
        try {
            MimeMessage msg = mail.createMimeMessage();
            MimeMessageHelper h = new MimeMessageHelper(msg, true, StandardCharsets.UTF_8.name());
            h.setFrom(from, fromName);
            h.setTo(to);
            h.setSubject(subject);
            h.setText(text, html);
            for (var img : inlineImages.entrySet()) {
                h.addInline(img.getKey(), img.getValue(), "image/png");
            }
            mail.send(msg);
            return true;
        } catch (MailException | jakarta.mail.MessagingException | java.io.UnsupportedEncodingException e) {
            // Never log credentials; the exception message from the mail server is safe and useful.
            log.warn("Email send failed: {}", e.getMessage());
            throw new ApiException(HttpStatus.BAD_GATEWAY, "EMAIL_SEND_FAILED",
                    "The email server refused the message. Check the MAIL_* settings.");
        }
    }
}
