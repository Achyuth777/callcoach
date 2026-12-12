package com.callcoach.auth;

import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.core.userdetails.UsernameNotFoundException;
import org.springframework.stereotype.Service;

import com.callcoach.user.domain.UserRepository;
import com.callcoach.user.domain.UserService;

/** Looks users up by email for login. */
@Service
public class AuthUserDetailsService implements UserDetailsService {

    private final UserRepository users;

    public AuthUserDetailsService(UserRepository users) {
        this.users = users;
    }

    @Override
    public UserDetails loadUserByUsername(String email) {
        return users.findByEmail(UserService.normalizeEmail(email))
                .map(user -> new AuthUser(user.getId(), user.getRole(), user.getPasswordHash()))
                .orElseThrow(() -> new UsernameNotFoundException("No user with that email"));
    }
}
