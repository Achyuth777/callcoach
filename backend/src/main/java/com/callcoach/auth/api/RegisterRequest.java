package com.callcoach.auth.api;

import com.callcoach.common.web.NoControlCharacters;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** Byte length and BCrypt limits are checked again by {@code PasswordPolicy}. */
public record RegisterRequest(
        @NotBlank @Email @Size(max = 254) @NoControlCharacters String email,
        @NotNull @Size(min = 12, max = 72, message = "must be 12 to 72 characters") String password,
        @NotBlank @Size(max = 60) @NoControlCharacters String displayName) { }
