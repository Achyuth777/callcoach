package com.callcoach.auth;

import java.io.Serial;
import java.util.Collection;
import java.util.List;
import java.util.UUID;

import org.springframework.security.core.CredentialsContainer;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

/**
 * The signed-in principal, stored (serialised) in the PostgreSQL-backed session.
 * Its name is the user id, so sessions can be found and deleted by user ({@code spring_session.principal_name}).
 */
public final class AuthUser implements UserDetails, CredentialsContainer {

    @Serial
    private static final long serialVersionUID = 1L;

    private final UUID id;
    private final String role;
    private String passwordHash;

    public AuthUser(UUID id, String role, String passwordHash) {
        this.id = id;
        this.role = role;
        this.passwordHash = passwordHash;
    }

    public UUID id() {
        return id;
    }

    @Override
    public String getUsername() {
        return id.toString();
    }

    @Override
    public String getPassword() {
        return passwordHash;
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return List.of(new SimpleGrantedAuthority("ROLE_" + role));
    }

    /** Called after authentication, so the hash is never stored in the session. */
    @Override
    public void eraseCredentials() {
        passwordHash = null;
    }
}
