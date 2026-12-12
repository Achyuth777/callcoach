package com.callcoach.evaluation.rubric;

import java.io.IOException;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.EnumMap;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;

import org.springframework.core.io.ClassPathResource;
import org.springframework.stereotype.Component;
import org.yaml.snakeyaml.LoaderOptions;
import org.yaml.snakeyaml.Yaml;
import org.yaml.snakeyaml.constructor.SafeConstructor;

import com.callcoach.evaluation.rubric.Rubric.Criterion;
import com.callcoach.interview.domain.InterviewType;

/**
 * All rubric versions, read once at startup from {@code classpath:rubrics/<type>/v<n>.yaml}. The highest version of a
 * type scores new interviews; older ones stay so that old reports keep their labels. A malformed file stops the
 * application from starting.
 */
@Component
public class RubricCatalog {

    private static final Set<Integer> ANCHORS = Set.of(1, 3, 5);

    private final Map<InterviewType, Rubric> current = new EnumMap<>(InterviewType.class);
    private final Map<String, Rubric> byVersion = new HashMap<>();

    public RubricCatalog() {
        for (InterviewType type : InterviewType.values()) {
            String name = type.name().toLowerCase();
            for (int n = 1; ; n++) {
                ClassPathResource file = new ClassPathResource("rubrics/" + name + "/v" + n + ".yaml");
                if (!file.exists()) {
                    break;
                }
                Rubric rubric = load(file, type, name + "-v" + n);
                byVersion.put(rubric.version(), rubric);
                current.put(type, rubric);
            }
            if (!current.containsKey(type)) {
                throw new IllegalStateException("No rubric for " + type);
            }
        }
    }

    /** The rubric that scores new interviews of this type. */
    public Rubric current(InterviewType type) {
        return current.get(type);
    }

    public Optional<Rubric> find(String version) {
        return Optional.ofNullable(version).map(byVersion::get);
    }

    private static Rubric load(ClassPathResource file, InterviewType type, String version) {
        try (InputStream in = file.getInputStream()) {
            Object yaml = new Yaml(new SafeConstructor(new LoaderOptions())).load(in);
            return parse(yaml, type, version);
        } catch (IOException e) {
            throw new IllegalStateException("Cannot read rubric " + version, e);
        }
    }

    static Rubric parse(Object yaml, InterviewType type, String version) {
        if (!(yaml instanceof Map<?, ?> map) || !type.name().equals(map.get("type"))) {
            throw new IllegalStateException("Rubric " + version + " must have type " + type);
        }
        if (!(map.get("criteria") instanceof List<?> entries) || entries.isEmpty()) {
            throw new IllegalStateException("Rubric " + version + " needs criteria");
        }
        List<Criterion> criteria = new ArrayList<>();
        Set<String> keys = new HashSet<>();
        for (Object entry : entries) {
            if (!(entry instanceof Map<?, ?> criterion)) {
                throw new IllegalStateException("Rubric " + version + " has a malformed criterion");
            }
            String key = text(criterion, "key", version);
            if (!key.matches("[a-z][a-z_]*") || !keys.add(key)) {
                throw new IllegalStateException("Rubric " + version + " has an invalid or duplicate key: " + key);
            }
            criteria.add(new Criterion(key, text(criterion, "label", version), text(criterion, "description", version),
                    anchors(criterion, key, version)));
        }
        return new Rubric(type, version, criteria);
    }

    private static Map<Integer, String> anchors(Map<?, ?> criterion, String key, String version) {
        if (!(criterion.get("anchors") instanceof Map<?, ?> raw) || !raw.keySet().equals(ANCHORS)) {
            throw new IllegalStateException("Rubric " + version + " needs anchors 1, 3 and 5 for " + key);
        }
        Map<Integer, String> anchors = new HashMap<>();
        for (Integer score : ANCHORS) {
            anchors.put(score, text(raw, score, version));
        }
        return anchors;
    }

    private static String text(Map<?, ?> map, Object field, String version) {
        if (map.get(field) instanceof String value && !value.isBlank()) {
            return value.strip();
        }
        throw new IllegalStateException("Rubric " + version + " needs a non-empty '" + field + "'");
    }
}
