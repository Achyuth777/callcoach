package com.callcoach.auth.api;

import com.callcoach.common.web.NoControlCharacters;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ForgotPasswordRequest(@NotBlank @Email @Size(max = 254) @NoControlCharacters String email) { }
