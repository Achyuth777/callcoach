package com.callcoach.realtime.ws;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

import com.callcoach.realtime.session.SessionEvent;
import com.callcoach.realtime.session.SpeechTiming;

import tools.jackson.databind.json.JsonMapper;

class ClientMessageParserTest {

    private final ClientMessageParser parser = new ClientMessageParser(JsonMapper.builder().build());

    @Test
    void parsesEveryClientMessage() {
        assertThat(parser.parse("{\"type\":\"session.start\",\"voiceMode\":\"speech\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.StartRequested()));
        assertThat(parser.parse("{\"type\":\"turn.final\",\"text\":\"Hi\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.CandidateAnswered("Hi")));
        assertThat(parser.parse("{\"type\":\"answer.text\",\"text\":\"Typed\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.CandidateAnswered("Typed")));
        assertThat(parser.parse("{\"type\":\"playback.finished\",\"turnId\":\"4\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.PlaybackFinished(4)));
        assertThat(parser.parse("{\"type\":\"playback.finished\",\"turnId\":4}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.PlaybackFinished(4)));
        assertThat(parser.parse("{\"type\":\"question.repeat\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.RepeatRequested()));
        assertThat(parser.parse("{\"type\":\"reply.retry\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.ReplyRetryRequested()));
        assertThat(parser.parse("{\"type\":\"session.pause\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.PauseRequested()));
        assertThat(parser.parse("{\"type\":\"session.resume\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.ResumeRequested()));
        assertThat(parser.parse("{\"type\":\"session.end\"}"))
                .isEqualTo(new ClientMessage.Event(new SessionEvent.EndRequested()));
        assertThat(parser.parse("{\"type\":\"ping\"}")).isEqualTo(new ClientMessage.Ping());
    }

    @Test
    void spokenAnswersCarryTheirTiming() {
        assertThat(answer("{\"startDelayMs\":900,\"speechMs\":12000,\"longPauses\":2}"))
                .isEqualTo(new SessionEvent.CandidateAnswered("Hi", new SpeechTiming(900, 12_000, 2)));
        assertThat(answer("{\"startDelayMs\":900,\"speechMs\":12000,\"longPauses\":null}"))
                .isEqualTo(new SessionEvent.CandidateAnswered("Hi", new SpeechTiming(900, 12_000, null)));
    }

    @Test
    void senselessTimingIsIgnoredButTheAnswerCounts() {
        for (String timing : new String[] {"null", "5", "{}", "{\"startDelayMs\":-1,\"speechMs\":1}",
                "{\"startDelayMs\":1,\"speechMs\":1.5}", "{\"startDelayMs\":1,\"speechMs\":99999999999}",
                "{\"startDelayMs\":1,\"speechMs\":1,\"longPauses\":\"x\"}"}) {
            assertThat(answer(timing)).as(timing).isEqualTo(new SessionEvent.CandidateAnswered("Hi", null));
        }
    }

    private SessionEvent answer(String timing) {
        ClientMessage message = parser.parse("{\"type\":\"turn.final\",\"text\":\"Hi\",\"timing\":" + timing + "}");
        return ((ClientMessage.Event) message).event();
    }

    @Test
    void dropsCharactersTheDatabaseCannotStore() {
        ClientMessage message = parser.parse("{\"type\":\"answer.text\",\"text\":\"a\\u0000b\\u001b\\nc\"}");
        assertThat(((ClientMessage.Event) message).event()).isEqualTo(new SessionEvent.CandidateAnswered("ab\nc", null));
    }

    @Test
    void rejectsMalformedMessages() {
        assertThat(parser.parse("not json")).isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("[1,2]")).isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":7}")).isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":\"dance\"}")).isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":\"session.start\",\"voiceMode\":\"telepathy\"}"))
                .isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":\"turn.final\",\"text\":5}")).isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":\"playback.finished\",\"turnId\":\"x\"}"))
                .isInstanceOf(ClientMessage.Invalid.class);
        assertThat(parser.parse("{\"type\":\"playback.finished\",\"turnId\":-1}"))
                .isInstanceOf(ClientMessage.Invalid.class);
    }
}
