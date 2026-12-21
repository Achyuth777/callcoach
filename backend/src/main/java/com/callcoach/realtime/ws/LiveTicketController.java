package com.callcoach.realtime.ws;

import java.util.UUID;

import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AuthUser;
import com.callcoach.interview.domain.InterviewService;

import jakarta.servlet.http.HttpServletRequest;

@RestController
@RequestMapping("/api/v1/interviews/{id}")
class LiveTicketController {

    record LiveTicket(String ticket) { }

    private final InterviewService interviews;
    private final SocketTickets tickets;

    LiveTicketController(InterviewService interviews, SocketTickets tickets) {
        this.interviews = interviews;
        this.tickets = tickets;
    }

    /** A one-time ticket to open this interview's socket. 404 for someone else's interview. */
    @PostMapping("/live-ticket")
    LiveTicket ticket(@PathVariable UUID id, @AuthenticationPrincipal AuthUser principal, HttpServletRequest request) {
        interviews.get(principal.id(), id);
        return new LiveTicket(tickets.issue(principal.id(), id, request.getSession().getId()));
    }
}
