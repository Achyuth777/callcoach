package com.callcoach.auth.api;

import com.callcoach.common.web.NoControlCharacters;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank @Size(max = 254) @NoControlCharacters String email,
        @NotBlank @Size(max = 200) String password) { }
