package dev.reanhamkke.auth;

import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Date;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

class JwtServiceTest {
    private static final String SECRET = "test-secret-0123456789-abcdefghijklmnopqrstuvwxyz";

    private JwtService service(String secret, Duration ttl) {
        return new JwtService(new JwtProperties(secret, ttl, Duration.ofDays(30)));
    }

    @Test
    void issuesAndVerifiesTokens() {
        JwtService jwt = service(SECRET, Duration.ofMinutes(15));
        String token = jwt.issueAccessToken(42L, "a@b.c", List.of("USER", "ADMIN"));
        AuthUser u = jwt.verify(token).orElseThrow();
        assertThat(u.id()).isEqualTo(42L);
        assertThat(u.email()).isEqualTo("a@b.c");
        assertThat(u.roles()).containsExactly("USER", "ADMIN");
        assertThat(u.isAdmin()).isTrue();
        assertThat(jwt.accessTokenTtlSeconds()).isEqualTo(900);
    }

    @Test
    void rejectsTamperedForeignAndExpiredTokens() {
        JwtService jwt = service(SECRET, Duration.ofMinutes(15));
        String token = jwt.issueAccessToken(1L, "a@b.c", List.of("USER"));
        assertThat(jwt.verify(token.substring(0, token.length() - 2) + "xx")).isEmpty();
        assertThat(service(SECRET + "-other", Duration.ofMinutes(15)).verify(token)).isEmpty();
        assertThat(jwt.verify("not-a-jwt")).isEmpty();

        String expired = Jwts.builder().issuer("reanhamkke").subject("1").claim("roles", List.of("USER"))
                .expiration(new Date(System.currentTimeMillis() - 60_000))
                .signWith(Keys.hmacShaKeyFor(SECRET.getBytes(StandardCharsets.UTF_8))).compact();
        assertThat(jwt.verify(expired)).isEmpty();
    }

    @Test
    void refusesShortSecrets() {
        assertThatThrownBy(() -> service("too-short", Duration.ofMinutes(15))).isInstanceOf(IllegalStateException.class);
    }

    @Test
    void opaqueTokensAreRandomAndHashedDeterministically() {
        String a = TokenHasher.newToken(), b = TokenHasher.newToken();
        assertThat(a).isNotEqualTo(b);
        assertThat(TokenHasher.hash(a)).hasSize(64).isEqualTo(TokenHasher.hash(a)).isNotEqualTo(TokenHasher.hash(b));
    }
}
