package dev.reanhamkke.notification;

import dev.reanhamkke.auth.JwtProperties;
import org.springframework.stereotype.Component;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.util.Base64;
import java.util.Optional;

/** Stateless one-click unsubscribe tokens: "<userId>.<HMAC-SHA256(userId)>" signed with the app secret. */
@Component
public class UnsubscribeTokens {
    private static final String PURPOSE = "email-unsubscribe:";
    private final byte[] key;

    public UnsubscribeTokens(JwtProperties jwt) {
        this.key = jwt.secret().getBytes(StandardCharsets.UTF_8);
    }

    public String create(long userId) {
        return userId + "." + sign(userId);
    }

    public Optional<Long> verify(String token) {
        if (token == null) return Optional.empty();
        int dot = token.indexOf('.');
        if (dot <= 0) return Optional.empty();
        try {
            long id = Long.parseLong(token.substring(0, dot));
            byte[] expected = sign(id).getBytes(StandardCharsets.US_ASCII);
            byte[] given = token.substring(dot + 1).getBytes(StandardCharsets.US_ASCII);
            return MessageDigest.isEqual(expected, given) ? Optional.of(id) : Optional.empty();
        } catch (NumberFormatException e) {
            return Optional.empty();
        }
    }

    private String sign(long userId) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(key, "HmacSHA256"));
            byte[] sig = mac.doFinal((PURPOSE + userId).getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(sig);
        } catch (Exception e) {
            throw new IllegalStateException("HMAC unavailable", e);
        }
    }
}
