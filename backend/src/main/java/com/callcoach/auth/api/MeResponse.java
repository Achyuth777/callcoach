package com.callcoach.auth.api;

import java.util.UUID;

import com.callcoach.user.domain.User;

/** The current user as the frontend sees it. Never includes the password hash. */
public record MeResponse(UUID id, String email, String displayName, boolean consentRequired,
                         boolean emailVerificationRequired, boolean admin,
                         boolean guest) {

    public static MeResponse of(User user, boolean consentRequired, boolean emailVerificationRequired) {
        return new MeResponse(user.getId(), user.getEmail(), user.getDisplayName(), consentRequired,
                emailVerificationRequired, "ADMIN".equals(user.getRole()), user.isGuest());
    }
}
