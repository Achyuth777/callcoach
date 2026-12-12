package com.callcoach.interview.persona;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class PersonaCatalogTest {

    @Test
    void loadsTheShippedPersonasSortedByName() {
        PersonaCatalog catalog = new PersonaCatalog();

        assertThat(catalog.all()).hasSizeGreaterThanOrEqualTo(2);
        assertThat(catalog.all()).extracting(Persona::name).isSorted();
        Persona alex = catalog.find("alex").orElseThrow();
        assertThat(alex.style()).isEqualTo("friendly");
        assertThat(alex.voiceHints()).isNotEmpty();
    }

    @Test
    void unknownOrMissingKeysAreNotFound() {
        PersonaCatalog catalog = new PersonaCatalog();

        assertThat(catalog.find("nobody")).isEmpty();
        assertThat(catalog.find(null)).isEmpty();
    }

    @Test
    void anEmptyLocationStopsStartup() {
        assertThatThrownBy(() -> new PersonaCatalog("classpath:no-such-folder/*.yaml"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("No personas");
    }
}
