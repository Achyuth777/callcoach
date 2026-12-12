package com.callcoach.interview.persona;

import java.io.IOException;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

import org.springframework.beans.factory.config.YamlMapFactoryBean;
import org.springframework.core.io.Resource;
import org.springframework.core.io.support.PathMatchingResourcePatternResolver;
import org.springframework.stereotype.Component;

/**
 * The interviewer personas, read once at startup from {@code classpath:personas/*.yaml}.
 * A malformed file stops the application from starting, so a bad persona is never offered to users.
 */
@Component
public class PersonaCatalog {

    static final String LOCATION = "classpath:personas/*.yaml";

    private final Map<String, Persona> byKey;

    public PersonaCatalog() {
        this(LOCATION);
    }

    PersonaCatalog(String location) {
        Map<String, Persona> loaded = new LinkedHashMap<>();
        for (Resource resource : resources(location)) {
            Persona persona = parse(resource);
            if (loaded.putIfAbsent(persona.key(), persona) != null) {
                throw new IllegalStateException("Duplicate persona key: " + persona.key());
            }
        }
        if (loaded.isEmpty()) {
            throw new IllegalStateException("No personas found at " + location);
        }
        this.byKey = Map.copyOf(loaded);
    }

    /** All personas, sorted by name, for the setup page. */
    public List<Persona> all() {
        return byKey.values().stream().sorted(Comparator.comparing(Persona::name)).toList();
    }

    public Optional<Persona> find(String key) {
        return Optional.ofNullable(key).map(byKey::get);
    }

    private static Resource[] resources(String location) {
        try {
            return new PathMatchingResourcePatternResolver().getResources(location);
        } catch (IOException missingFolder) {
            throw new IllegalStateException("No personas found at " + location, missingFolder);
        }
    }

    private static Persona parse(Resource resource) {
        YamlMapFactoryBean yaml = new YamlMapFactoryBean();
        yaml.setResources(resource);
        Map<String, Object> map = yaml.getObject();
        String file = resource.getFilename();
        if (map == null || file == null) {
            throw new IllegalStateException("Empty persona file: " + resource);
        }
        String key = text(map, "key", file);
        if (!file.equals(key + ".yaml")) {
            throw new IllegalStateException("Persona key '" + key + "' must match its file name: " + file);
        }
        String style = text(map, "style", file);
        if (!Persona.STYLES.contains(style)) {
            throw new IllegalStateException("Unknown persona style '" + style + "' in " + file);
        }
        return new Persona(key, text(map, "name", file), style, text(map, "description", file),
                textList(map, "voiceHints", file), text(map, "avatarKey", file));
    }

    private static String text(Map<String, Object> map, String field, String file) {
        if (map.get(field) instanceof String value && !value.isBlank()) {
            return value.strip();
        }
        throw new IllegalStateException("Persona file " + file + " needs a non-empty '" + field + "'");
    }

    private static List<String> textList(Map<String, Object> map, String field, String file) {
        if (!(map.get(field) instanceof List<?> values)) {
            throw new IllegalStateException("Persona file " + file + " needs a list '" + field + "'");
        }
        List<String> result = new ArrayList<>();
        for (Object value : values) {
            if (!(value instanceof String text) || text.isBlank()) {
                throw new IllegalStateException("Persona file " + file + " has an empty entry in '" + field + "'");
            }
            result.add(text.strip());
        }
        return result;
    }
}
