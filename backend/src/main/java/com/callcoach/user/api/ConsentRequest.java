package com.callcoach.user.api;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** {@code consentVersion} is the version of the consent text the user was shown. */
public record ConsentRequest(@NotBlank @Size(max = 40) String consentVersion) { }
