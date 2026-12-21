package com.callcoach.auth.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ResetPasswordRequest(
        @NotBlank @Size(max = 100) String token,
        @NotNull @Size(min = 12, max = 72, message = "must be 12 to 72 characters") String password) { }
