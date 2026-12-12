package com.callcoach.user.domain;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PasswordPolicyTest {

    @Test
    void acceptsTwelveToSeventyTwoBytes() {
        assertThatCode(() -> PasswordPolicy.check("a".repeat(12))).doesNotThrowAnyException();
        assertThatCode(() -> PasswordPolicy.check("a".repeat(72))).doesNotThrowAnyException();
    }

    @Test
    void rejectsShortPasswords() {
        assertThatThrownBy(() -> PasswordPolicy.check("a".repeat(11))).isInstanceOf(InvalidPasswordException.class);
    }

    @Test
    void rejectsMoreThanSeventyTwoUtf8Bytes() {
        // 25 three-byte characters = 75 bytes: BCrypt would silently ignore the tail, so refuse it.
        assertThatThrownBy(() -> PasswordPolicy.check("€".repeat(25))).isInstanceOf(InvalidPasswordException.class);
    }
}
