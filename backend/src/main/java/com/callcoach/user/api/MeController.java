package com.callcoach.user.api;

import com.callcoach.user.domain.User;
import com.callcoach.user.domain.GuestRestrictionException;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AccountDeletionService;
import com.callcoach.auth.AuthUser;
import com.callcoach.user.domain.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import jakarta.validation.Valid;

/** Actions on the signed-in user's own account. */
@RestController
@RequestMapping("/api/v1/me")
public class MeController {

    private final UserService userService;
    private final AccountDeletionService accountDeletion;

    public MeController(UserService userService, AccountDeletionService accountDeletion) {
        this.userService = userService;
        this.accountDeletion = accountDeletion;
    }

    /** FR-2: records that the user accepted the current consent text. */
    @PostMapping("/consent")
    public ResponseEntity<Void> consent(@AuthenticationPrincipal AuthUser principal,
                                        @Valid @RequestBody ConsentRequest request) {
        userService.recordConsent(principal.id(), request.consentVersion());
        return ResponseEntity.noContent().build();
    }

    /** FR-3: deletes the account, all its data and every session (other devices are signed out too). */
    @DeleteMapping
    public ResponseEntity<Void> deleteAccount(@AuthenticationPrincipal AuthUser principal, HttpServletRequest request) {
        // Deleting would free a place under the daily guest cap, so that the cap would never fill.
        if (userService.findById(principal.id()).map(User::isGuest).orElse(false)) {
            throw new GuestRestrictionException("Demo accounts are deleted automatically within a day.");
        }
        accountDeletion.deleteAccount(principal.id());
        HttpSession session = request.getSession(false);
        if (session != null) {
            session.invalidate();
        }
        SecurityContextHolder.clearContext();
        return ResponseEntity.noContent().build();
    }
}
