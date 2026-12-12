package com.callcoach.user.domain;

import java.nio.charset.StandardCharsets;

/**
 * Password rules: at least 12 characters (ARCHITECTURE §7.1) and at most 72 UTF-8 bytes, because BCrypt
 * ignores everything after byte 72 and Spring Security rejects longer input.
 */
public final class PasswordPolicy {

    public static final int MIN_CHARACTERS = 12;
    public static final int MAX_BYTES = 72;

    private PasswordPolicy() { }

    public static void check(String password) {
        if (password == null || password.codePointCount(0, password.length()) < MIN_CHARACTERS) {
            throw new InvalidPasswordException("Use at least " + MIN_CHARACTERS + " characters.");
        }
        if (!fitsBcrypt(password)) {
            throw new InvalidPasswordException("Use at most " + MAX_BYTES + " bytes (about 72 plain letters).");
        }
    }

    public static boolean fitsBcrypt(String password) {
        return password.getBytes(StandardCharsets.UTF_8).length <= MAX_BYTES;
    }
}
