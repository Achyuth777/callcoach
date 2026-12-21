package com.callcoach.common.config;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;
import org.springframework.boot.SpringApplication;
import org.springframework.mock.env.MockEnvironment;

class NeonDatabaseUrlTest {

    private static final String NEON =
            "postgresql://owner:p%40ss@ep-x.aws.neon.tech/neondb?sslmode=require&channel_binding=require";

    private static MockEnvironment process(MockEnvironment environment) {
        new NeonDatabaseUrl().postProcessEnvironment(environment, new SpringApplication());
        return environment;
    }

    @Test
    void aNeonConnectionStringBecomesJdbcSettings() {
        MockEnvironment environment = process(new MockEnvironment().withProperty("DATABASE_URL_UNPOOLED", NEON));
        assertThat(environment.getProperty("DB_URL")).isEqualTo(
                "jdbc:postgresql://ep-x.aws.neon.tech/neondb?sslmode=require&channelBinding=require");
        assertThat(environment.getProperty("DB_USERNAME")).isEqualTo("owner");
        assertThat(environment.getProperty("DB_PASSWORD")).isEqualTo("p@ss");
    }

    @Test
    void anExplicitDbUrlWins() {
        MockEnvironment environment = process(new MockEnvironment()
                .withProperty("DB_URL", "jdbc:postgresql://localhost/callcoach").withProperty("DATABASE_URL", NEON));
        assertThat(environment.getProperty("DB_URL")).isEqualTo("jdbc:postgresql://localhost/callcoach");
        assertThat(environment.getProperty("DB_PASSWORD")).isNull();
    }

    @Test
    void surroundingQuotesAreIgnored() {
        assertThat(NeonDatabaseUrl.settings("'" + NEON + "'")).isEqualTo(NeonDatabaseUrl.settings(NEON));
    }

    @Test
    void anUnreadableValueIsNotRepeatedEither() {
        assertThatThrownBy(() -> NeonDatabaseUrl.settings("psql 'postgresql://a:secret@h/d'"))
                .isInstanceOf(IllegalStateException.class).hasNoCause().hasMessageNotContaining("secret");
    }

    @Test
    void aBadValueFailsWithoutRepeatingIt() {
        assertThatThrownBy(() -> process(new MockEnvironment().withProperty("DATABASE_URL", "mysql://a:secret@h/d")))
                .isInstanceOf(IllegalStateException.class).hasMessageNotContaining("secret");
    }
}
