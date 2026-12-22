package com.callcoach.realtime.protocol;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;

import org.junit.jupiter.api.Test;

import tools.jackson.databind.json.JsonMapper;

class ServerMessageTest {

    private final JsonMapper json = JsonMapper.builder().build();

    @Test
    void everyMessageCarriesItsType() {
        var state = json.readTree(json.writeValueAsString(new ServerMessage.State("LISTENING")));
        assertThat(state.path("type").asString()).isEqualTo("state");
        assertThat(state.path("value").asString()).isEqualTo("LISTENING");
        assertThat(state.size()).isEqualTo(2);
    }

    @Test
    void fieldsMatchTheContract() {
        var text = json.readTree(json.writeValueAsString(new ServerMessage.InterviewerText("3", "Hi")));
        assertThat(text.path("type").asString()).isEqualTo("interviewer.text");
        assertThat(text.path("turnId").asString()).isEqualTo("3");
        assertThat(text.path("delta").asString()).isEqualTo("Hi");

        var snapshot = json.readTree(json.writeValueAsString(new ServerMessage.Snapshot("READY",
                List.of(new ServerMessage.SnapshotTurn("0", "INTERVIEWER", "Hello")), 0, 600)));
        assertThat(snapshot.path("type").asString()).isEqualTo("session.snapshot");
        assertThat(snapshot.path("turns").path(0).path("speaker").asString()).isEqualTo("INTERVIEWER");
        assertThat(snapshot.path("remainingSeconds").asLong()).isEqualTo(600);
        assertThat(snapshot.path("turns").path(0).has("streaming")).isFalse();

        var streaming = json.readTree(json.writeValueAsString(
                new ServerMessage.SnapshotTurn("2", "INTERVIEWER", "Tell me ", true)));
        assertThat(streaming.path("streaming").asBoolean()).isTrue();

        var pong = json.readTree(json.writeValueAsString(new ServerMessage.Pong()));
        assertThat(pong.toString()).isEqualTo("{\"type\":\"pong\"}");
    }
}
