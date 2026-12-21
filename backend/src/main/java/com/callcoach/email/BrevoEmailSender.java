package com.callcoach.email;

import java.io.IOException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.List;
import java.util.Map;

import tools.jackson.databind.ObjectMapper;

/**
 * Brevo's HTTPS API (free tier). HTTPS, not SMTP: free hosts block the mail ports. Tried twice when Brevo cannot be
 * reached or answers with a server error.
 */
class BrevoEmailSender implements EmailSender {

    private final EmailProperties properties;
    private final ObjectMapper json;
    private final HttpClient http;

    BrevoEmailSender(EmailProperties properties, ObjectMapper json) {
        this.properties = properties;
        this.json = json;
        this.http = HttpClient.newBuilder().connectTimeout(properties.timeout()).build();
    }

    @Override
    public void send(String to, String subject, String text) {
        HttpRequest request = HttpRequest.newBuilder(properties.endpoint())
                .timeout(properties.timeout())
                .header("api-key", properties.apiKey())
                .header("Content-Type", "application/json")
                .header("Accept", "application/json")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(Map.of(
                        "sender", Map.of("email", properties.from(), "name", properties.fromName()),
                        "to", List.of(Map.of("email", to)),
                        "subject", subject,
                        "textContent", text))))
                .build();
        int status = attempt(request);
        if (status < 0 || status >= 500) {
            status = attempt(request);
        }
        if (status < 200 || status >= 300) {
            // The status only: the body and the request can repeat the address.
            throw new IllegalStateException(status < 0 ? "Brevo could not be reached" : "Brevo answered " + status);
        }
    }

    private int attempt(HttpRequest request) {
        try {
            return http.send(request, HttpResponse.BodyHandlers.discarding()).statusCode();
        } catch (IOException e) {
            return -1;
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("Interrupted while sending email", e);
        }
    }
}
