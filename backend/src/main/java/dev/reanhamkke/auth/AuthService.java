package dev.reanhamkke.auth;

import dev.reanhamkke.common.ApiException;
import dev.reanhamkke.user.*;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.Instant;

@Service
public class AuthService {
    private static final Logger log = LoggerFactory.getLogger(AuthService.class);

    private final UserRepository users;
    private final UserService userService;
    private final UserMapper mapper;
    private final PasswordEncoder encoder;
    private final JwtService jwt;
    private final JwtProperties jwtProps;
    private final RefreshTokenRepository refreshTokens;
    private final PasswordResetTokenRepository resetTokens;
    private final Duration resetTtl;
    private final String frontendBaseUrl;
    private final GoogleTokenVerifier google;
    private final dev.reanhamkke.notification.EmailSender mailer;

    public AuthService(UserRepository users, UserService userService, UserMapper mapper, PasswordEncoder encoder,
                       JwtService jwt, JwtProperties jwtProps, RefreshTokenRepository refreshTokens,
                       PasswordResetTokenRepository resetTokens,
                       @Value("${app.password-reset.token-ttl:PT1H}") Duration resetTtl,
                       @Value("${app.frontend-base-url}") String frontendBaseUrl,
                       GoogleTokenVerifier google,
                       dev.reanhamkke.notification.EmailSender mailer) {
        this.users = users;
        this.userService = userService;
        this.mapper = mapper;
        this.encoder = encoder;
        this.jwt = jwt;
        this.jwtProps = jwtProps;
        this.refreshTokens = refreshTokens;
        this.resetTokens = resetTokens;
        this.resetTtl = resetTtl;
        this.frontendBaseUrl = frontendBaseUrl;
        this.google = google;
        this.mailer = mailer;
    }

    public record AuthResponse(String accessToken, String refreshToken, long expiresIn, UserDto user) {}

    @Transactional
    public AuthResponse register(String email, String password, String displayName) {
        User u = userService.createUser(email, password, displayName, Role.USER);
        return issueTokens(u);
    }

    @Transactional
    public AuthResponse login(String email, String password) {
        User u = users.findByEmailIgnoreCase(email.trim())
                .filter(x -> x.hasPassword() && encoder.matches(password, x.getPasswordHash()))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS",
                        "Email or password is incorrect"));
        if (!u.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "This account has been deactivated");
        }
        u.setLastActiveAt(Instant.now());
        return issueTokens(u);
    }

    /**
     * Sign in with Google: verify the ID token, then use the account linked to this Google subject,
     * else link the account with the same (Google-verified) email, else create a new learner account.
     */
    @Transactional
    public AuthResponse google(String credential) {
        GoogleTokenVerifier.GoogleIdentity id = google.verify(credential);
        if (id.email() == null || !id.emailVerified()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "GOOGLE_EMAIL_UNVERIFIED",
                    "Your Google account's email address isn't verified yet");
        }
        User u = users.findByGoogleSubject(id.subject())
                .or(() -> users.findByEmailIgnoreCase(id.email().trim()).map(existing -> {
                    if (existing.getGoogleSubject() == null) existing.setGoogleSubject(id.subject());
                    return existing;
                }))
                .orElseGet(() -> {
                    String name = id.name() != null && !id.name().isBlank()
                            ? id.name().trim() : id.email().substring(0, id.email().indexOf('@'));
                    User created = userService.createUser(id.email(), null,
                            name.length() > 100 ? name.substring(0, 100) : name, Role.USER);
                    created.setGoogleSubject(id.subject());
                    return created;
                });
        if (!u.isActive()) {
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "This account has been deactivated");
        }
        u.setLastActiveAt(Instant.now());
        u.touch();
        return issueTokens(u);
    }

    /** Revocations must survive the 401/403 thrown below, hence noRollbackFor. */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthResponse refresh(String rawToken) {
        Instant now = Instant.now();
        RefreshToken current = refreshTokens.findByTokenHash(TokenHasher.hash(rawToken))
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN",
                        "Refresh token is invalid"));
        if (current.getRevokedAt() != null) {
            // Reuse of a rotated token: assume theft and revoke the whole family for this user.
            refreshTokens.revokeAllForUser(current.getUserId(), now);
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token has been revoked");
        }
        if (!current.isUsable(now)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token has expired");
        }
        User u = users.findById(current.getUserId()).orElseThrow(() -> ApiException.unauthorized("Unknown user"));
        if (!u.isActive()) {
            current.revoke(now, null);
            throw new ApiException(HttpStatus.FORBIDDEN, "ACCOUNT_DISABLED", "This account has been deactivated");
        }
        u.setLastActiveAt(now);
        String raw = TokenHasher.newToken();
        RefreshToken next = refreshTokens.save(new RefreshToken(u.getId(), TokenHasher.hash(raw),
                now.plus(jwtProps.refreshTokenTtl())));
        current.revoke(now, next.getId());
        return new AuthResponse(jwt.issueAccessToken(u.getId(), u.getEmail(), u.roleNames()), raw,
                jwt.accessTokenTtlSeconds(), mapper.toDto(u));
    }

    @Transactional
    public void logout(String rawToken) {
        refreshTokens.findByTokenHash(TokenHasher.hash(rawToken)).ifPresent(t -> {
            if (t.getRevokedAt() == null) t.revoke(Instant.now(), null);
        });
    }

    @Transactional
    public void forgotPassword(String email) {
        users.findByEmailIgnoreCase(email.trim()).filter(User::isActive).ifPresent(u -> {
            String raw = TokenHasher.newToken();
            resetTokens.save(new PasswordResetToken(u.getId(), TokenHasher.hash(raw), Instant.now().plus(resetTtl)));
            String link = frontendBaseUrl + "/reset-password?token=" + raw;
            if (mailer.isConfigured()) {
                try {
                    mailer.send(u.getEmail(), "Reset your ReanHamkke password",
                            "Hi " + u.getProfile().getDisplayName() + ",\n\nUse this link to choose a new password "
                                    + "(it works once and expires in " + resetTtl.toMinutes() + " minutes):\n" + link
                                    + "\n\nIf you didn't ask for this, you can ignore this email.\n",
                            "<p>Hi " + org.springframework.web.util.HtmlUtils.htmlEscape(u.getProfile().getDisplayName())
                                    + ",</p><p><a href=\"" + org.springframework.web.util.HtmlUtils.htmlEscape(link)
                                    + "\">Choose a new password</a>. The link works once and expires in "
                                    + resetTtl.toMinutes() + " minutes.</p><p>If you didn't ask for this, you can ignore this email.</p>");
                } catch (ApiException e) {
                    // Don't reveal mail problems to the requester (the endpoint always answers 202).
                    log.warn("Password reset email could not be sent for user id {}", u.getId());
                }
            } else {
                // Dev delivery channel: no mail server is configured, so the link is logged. Never log passwords.
                log.info("[DEV] Password reset link for user id {}: {}", u.getId(), link);
            }
        });
    }

    @Transactional
    public void resetPassword(String rawToken, String newPassword) {
        Instant now = Instant.now();
        PasswordResetToken t = resetTokens.findByTokenHash(TokenHasher.hash(rawToken))
                .filter(x -> x.isUsable(now))
                .orElseThrow(() -> new ApiException(HttpStatus.BAD_REQUEST, "INVALID_RESET_TOKEN",
                        "This reset link is invalid or has expired"));
        User u = users.findById(t.getUserId()).orElseThrow(() -> ApiException.notFound("User"));
        u.setPasswordHash(encoder.encode(newPassword));
        u.touch();
        t.markUsed(now);
        resetTokens.invalidateAllForUser(u.getId(), now);
        refreshTokens.revokeAllForUser(u.getId(), now);
    }

    private AuthResponse issueTokens(User u) {
        String raw = TokenHasher.newToken();
        refreshTokens.save(new RefreshToken(u.getId(), TokenHasher.hash(raw),
                Instant.now().plus(jwtProps.refreshTokenTtl())));
        return new AuthResponse(jwt.issueAccessToken(u.getId(), u.getEmail(), u.roleNames()), raw,
                jwt.accessTokenTtlSeconds(), mapper.toDto(u));
    }
}
