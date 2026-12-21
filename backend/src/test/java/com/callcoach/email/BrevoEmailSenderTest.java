package com.callcoach.email;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import java.io.IOException;
import java.net.InetSocketAddress;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.Deque;
import java.util.List;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.mock.env.MockEnvironment;

import com.sun.net.httpserver.HttpServer;

import tools.jackson.databind.ObjectMapper;

class BrevoEmailSenderTest {

    private final Deque<Integer> answers = new ArrayDeque<>();
    private final List<String> bodies = new ArrayList<>();
    private final List<String> keys = new ArrayList<>();
    private HttpServer server;
    private EmailSender sender;

    @BeforeEach
    void start() throws IOException {
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/email", exchange -> {
            bodies.add(new String(exchange.getRequestBody().readAllBytes(), StandardCharsets.UTF_8));
            keys.add(exchange.getRequestHeaders().getFirst("api-key"));
            exchange.sendResponseHeaders(answers.isEmpty() ? 201 : answers.pop(), -1);
            exchange.close();
        });
        server.start();
        URI endpoint = URI.create("http://127.0.0.1:" + server.getAddress().getPort() + "/email");
        sender = new BrevoEmailSender(new EmailProperties("brevo", "test-key", "from@example.test", "CallCoach",
                endpoint, Duration.ofSeconds(5)), new ObjectMapper());
    }

    @AfterEach
    void stop() {
        server.stop(0);
    }

    @Test
    void sendsTheMessageWithTheKey() {
        sender.send("to@example.test", "Subject", "Hello");

        assertThat(keys).containsExactly("test-key");
        assertThat(bodies.get(0)).contains("to@example.test", "from@example.test", "Subject", "Hello");
    }

    @Test
    void triesAServerErrorOnceMore() {
        answers.add(503);

        sender.send("to@example.test", "Subject", "Text");

        assertThat(bodies).hasSize(2);
    }

    @Test
    void reportsARefusalWithoutRepeatingTheAddress() {
        answers.add(401);

        assertThatThrownBy(() -> sender.send("to@example.test", "Subject", "Text"))
                .hasMessage("Brevo answered 401");
        assertThat(bodies).hasSize(1);
    }

    @Test
    void printingLinksToTheLogIsRefusedOnAServer() {
        EmailProperties log = new EmailProperties("log", "", "", "CallCoach", null, Duration.ofSeconds(1));
        MockEnvironment prod = new MockEnvironment();
        prod.setActiveProfiles("prod");

        assertThatThrownBy(() -> new EmailConfig().emailSender(log, new ObjectMapper(), prod))
                .hasMessageContaining("local development only");
    }
}
