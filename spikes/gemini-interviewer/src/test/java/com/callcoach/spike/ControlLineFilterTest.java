package com.callcoach.spike;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Optional;

import org.junit.jupiter.api.Test;

class ControlLineFilterTest {

    @Test
    void passesSpeechThroughAndStripsTheControlLine() {
        ControlLineFilter f = new ControlLineFilter();
        StringBuilder spoken = new StringBuilder();
        spoken.append(f.accept("Thanks, that helps. "));
        spoken.append(f.accept("What did you learn?\n<<next_"));
        spoken.append(f.accept("question>>"));
        spoken.append(f.finish());
        assertEquals("Thanks, that helps. What did you learn?\n", spoken.toString());
        assertEquals(Optional.of("next_question"), f.control());
    }

    @Test
    void holdsBackASingleAngleBracketUntilItKnows() {
        ControlLineFilter f = new ControlLineFilter();
        assertEquals("Okay ", f.accept("Okay <"));
        assertEquals("", f.accept("<"));
        assertEquals("", f.accept("wrap_up>>"));
        assertEquals(Optional.of("wrap_up"), f.control());
    }

    @Test
    void releasesALoneAngleBracketThatIsNotAControlLine() {
        ControlLineFilter f = new ControlLineFilter();
        assertEquals("a ", f.accept("a <"));
        assertEquals("<b", f.accept("b"));
    }

    @Test
    void reportsAMissingControlLine() {
        ControlLineFilter f = new ControlLineFilter();
        assertEquals("No signal here.", f.accept("No signal here."));
        assertEquals("", f.finish());
        assertFalse(f.control().isPresent());
        assertFalse(f.controlSeen());
    }

    @Test
    void reportsAnInvalidControlValue() {
        ControlLineFilter f = new ControlLineFilter();
        f.accept("Hi. <<dance>>");
        f.finish();
        assertTrue(f.controlSeen());
        assertFalse(f.control().isPresent());
    }
}
