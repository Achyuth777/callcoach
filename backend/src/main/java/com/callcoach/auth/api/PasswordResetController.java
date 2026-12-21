package com.callcoach.auth.api;

import com.callcoach.user.domain.UserService;
import com.callcoach.user.domain.GuestRestrictionException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.reset.PasswordResetService;

import jakarta.validation.Valid;

/** Forgot password, for visitors who are not signed in. */
@RestController
@RequestMapping("/api/v1/auth/password")
public class PasswordResetController {

    private final PasswordResetService resets;

    public PasswordResetController(PasswordResetService resets) {
        this.resets = resets;
    }

    /** Always 202, so the answer does not tell whether the address has an account. */
    @PostMapping("/forgot")
    @ResponseStatus(HttpStatus.ACCEPTED)
    public void forgot(@Valid @RequestBody ForgotPasswordRequest request) {
        if (UserService.normalizeEmail(request.email()).endsWith(UserService.GUEST_DOMAIN)) {
            throw new GuestRestrictionException("Demo accounts have no password to reset.");
        }
        resets.requestLink(request.email());
    }

    @PostMapping("/reset")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void reset(@Valid @RequestBody ResetPasswordRequest request) {
        resets.reset(request.token(), request.password());
    }
}
