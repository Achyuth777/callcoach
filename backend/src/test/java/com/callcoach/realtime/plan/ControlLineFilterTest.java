package com.callcoach.realtime.plan;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

class ControlLineFilterTest {

    @Test
    void passesSpeechThroughAndStripsTheControlLine() {
        ControlLineFilter f = new ControlLineFilter();
        String spoken = f.accept("Thanks, that helps. ") + f.accept("What did you learn?\n<<next_")
                + f.accept("question>>") + f.finish();
        assertThat(spoken).isEqualTo("Thanks, that helps. What did you learn?\n");
        assertThat(f.spokenText()).isEqualTo("Thanks, that helps. What did you learn?");
        assertThat(f.control()).isEqualTo(InterviewControl.NEXT_QUESTION);
        assertThat(f.controlPresent()).isTrue();
    }

    @Test
    void holdsBackASingleAngleBracketUntilItKnows() {
        ControlLineFilter f = new ControlLineFilter();
        assertThat(f.accept("Okay <")).isEqualTo("Okay ");
        assertThat(f.accept("<")).isEmpty();
        assertThat(f.accept(" wrap_up >>\n")).isEmpty();
        assertThat(f.control()).isEqualTo(InterviewControl.WRAP_UP);
    }

    @Test
    void releasesALoneAngleBracketThatIsNotAControlLine() {
        ControlLineFilter f = new ControlLineFilter();
        assertThat(f.accept("a <")).isEqualTo("a ");
        assertThat(f.accept("b")).isEqualTo("<b");
    }

    @Test
    void aMissingControlLineMeansFollowUp() {
        ControlLineFilter f = new ControlLineFilter();
        assertThat(f.accept("No signal here.")).isEqualTo("No signal here.");
        assertThat(f.finish()).isEmpty();
        assertThat(f.control()).isEqualTo(InterviewControl.FOLLOW_UP);
        assertThat(f.controlPresent()).isFalse();
    }

    @Test
    void anUnknownControlValueMeansFollowUpAndIsNotSpoken() {
        ControlLineFilter f = new ControlLineFilter();
        assertThat(f.accept("Hi. <<dance>>")).isEqualTo("Hi. ");
        assertThat(f.control()).isEqualTo(InterviewControl.FOLLOW_UP);
        assertThat(f.controlPresent()).isFalse();
        assertThat(f.spokenText()).isEqualTo("Hi.");
    }

    @Test
    void shiftOperatorsInAQuestionAreSpeech() {
        ControlLineFilter f = new ControlLineFilter();
        String spoken = f.accept("What does 1 <") + f.accept("< 3 give, and what does cout << ")
                + f.accept("x; print?\n<<next_question>>") + f.finish();
        assertThat(spoken).isEqualTo("What does 1 << 3 give, and what does cout << x; print?\n");
        assertThat(f.spokenText()).isEqualTo(spoken.strip());
        assertThat(f.control()).isEqualTo(InterviewControl.NEXT_QUESTION);
    }

    @Test
    void anUndecidedEndIsSpokenUnlessItIsACutOffControlLine() {
        ControlLineFilter code = new ControlLineFilter();
        assertThat(code.accept("Explain cout << value") + code.finish()).isEqualTo("Explain cout << value");
        ControlLineFilter cut = new ControlLineFilter();
        assertThat(cut.accept("Why?\n<<next_que") + cut.finish()).isEqualTo("Why?\n");
        assertThat(cut.spokenText()).isEqualTo("Why?");
    }

    @Test
    void endIsRecognised() {
        ControlLineFilter f = new ControlLineFilter();
        f.accept("Thank you for your time. <<end>>");
        assertThat(f.control()).isEqualTo(InterviewControl.END);
        assertThat(InterviewControl.END.wireValue()).isEqualTo("end");
    }
}
