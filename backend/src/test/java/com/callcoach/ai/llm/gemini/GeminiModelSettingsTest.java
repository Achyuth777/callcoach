package com.callcoach.ai.llm.gemini;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;

import org.junit.jupiter.api.Test;
import org.springframework.boot.env.YamlPropertySourceLoader;
import org.springframework.core.env.MapPropertySource;
import org.springframework.core.env.MutablePropertySources;
import org.springframework.core.env.PropertySourcesPropertyResolver;
import org.springframework.core.io.ClassPathResource;

/** The model settings in the real application.yml. */
class GeminiModelSettingsTest {

    private static final String PRIMARY = "callcoach.llm.gemini.primary-model";
    private static final String FALLBACK = "callcoach.llm.gemini.fallback-model";

    @Test
    void modelsHaveDefaults() throws Exception {
        PropertySourcesPropertyResolver settings = settings(Map.of());
        assertThat(settings.getProperty(PRIMARY)).isEqualTo("gemini-3.5-flash-lite");
        assertThat(settings.getProperty(FALLBACK)).isEqualTo("gemini-flash-lite-latest");
    }

    @Test
    void modelsCanBeChosenWithEnvironmentVariables() throws Exception {
        PropertySourcesPropertyResolver settings = settings(
                Map.of("GEMINI_PRIMARY_MODEL", "model-a", "GEMINI_FALLBACK_MODEL", "model-b"));
        assertThat(settings.getProperty(PRIMARY)).isEqualTo("model-a");
        assertThat(settings.getProperty(FALLBACK)).isEqualTo("model-b");
    }

    private static PropertySourcesPropertyResolver settings(Map<String, Object> environment) throws Exception {
        MutablePropertySources sources = new MutablePropertySources();
        sources.addLast(new MapPropertySource("environment", environment));
        new YamlPropertySourceLoader().load("application", new ClassPathResource("application.yml"))
                .forEach(sources::addLast);
        return new PropertySourcesPropertyResolver(sources);
    }
}
