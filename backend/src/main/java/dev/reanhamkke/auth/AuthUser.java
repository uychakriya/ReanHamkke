package dev.reanhamkke.auth;

import java.util.List;

/** Authenticated principal extracted from a verified access token. */
public record AuthUser(Long id, String email, List<String> roles) {
    public boolean isAdmin() { return roles.contains("ADMIN"); }
}
