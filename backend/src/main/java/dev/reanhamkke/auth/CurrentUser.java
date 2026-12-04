package dev.reanhamkke.auth;

import dev.reanhamkke.common.ApiException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

public final class CurrentUser {
    private CurrentUser() {}

    public static AuthUser get() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.getPrincipal() instanceof AuthUser u) return u;
        throw ApiException.unauthorized("Authentication required");
    }

    public static Long id() { return get().id(); }
}
