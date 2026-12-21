package com.callcoach.auth.api;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.BadCredentialsException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.core.context.SecurityContext;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.context.SecurityContextHolderStrategy;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfToken;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

import com.callcoach.auth.AuthUser;
import com.callcoach.auth.verify.EmailVerificationService;
import com.callcoach.user.domain.PasswordPolicy;
import com.callcoach.user.domain.User;
import com.callcoach.user.domain.UserNotFoundException;
import com.callcoach.user.domain.UserService;

import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;

/** Registration, login and the current user. Logout is handled by Spring Security's logout filter. */
@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final UserService userService;
    private final AuthenticationManager authenticationManager;
    private final SecurityContextRepository securityContextRepository;
    private final CsrfTokenRepository csrfTokenRepository;
    private final EmailVerificationService verification;
    private final SecurityContextHolderStrategy contextHolder = SecurityContextHolder.getContextHolderStrategy();

    public AuthController(UserService userService, AuthenticationManager authenticationManager,
                          SecurityContextRepository securityContextRepository, CsrfTokenRepository csrfTokenRepository,
                          EmailVerificationService verification) {
        this.verification = verification;
        this.userService = userService;
        this.authenticationManager = authenticationManager;
        this.securityContextRepository = securityContextRepository;
        this.csrfTokenRepository = csrfTokenRepository;
    }

    /** The SPA calls this before its first state-changing request, and again after login and logout. */
    @GetMapping("/csrf")
    public CsrfResponse csrf(CsrfToken token) {
        return new CsrfResponse(token.getToken(), token.getHeaderName());
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public MeResponse register(@Valid @RequestBody RegisterRequest request) {
        User user = userService.register(request.email(), request.password(), request.displayName());
        verification.sendLink(user.getId()); // the account is saved by now
        return me(user);
    }

    @PostMapping("/login")
    public ResponseEntity<Void> login(@Valid @RequestBody LoginRequest body,
                                      HttpServletRequest request, HttpServletResponse response) {
        if (!PasswordPolicy.fitsBcrypt(body.password())) {
            throw new BadCredentialsException("Password longer than BCrypt accepts");
        }
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(body.email(), body.password()));
        startSession(authentication, request, response);
        return ResponseEntity.noContent().build();
    }

    /** A demo account and its session, for visitors. Someone already signed in keeps their own account. */
    @PostMapping("/guest")
    public ResponseEntity<MeResponse> guest(@AuthenticationPrincipal AuthUser principal,
                                            HttpServletRequest request, HttpServletResponse response) {
        if (principal != null) {
            return ResponseEntity.ok(me(principal));
        }
        User user = userService.createGuest();
        AuthUser guest = new AuthUser(user.getId(), user.getRole(), null);
        startSession(UsernamePasswordAuthenticationToken.authenticated(guest, null, guest.getAuthorities()),
                request, response);
        return ResponseEntity.status(HttpStatus.CREATED).body(me(guest));
    }

    private void startSession(Authentication authentication, HttpServletRequest request, HttpServletResponse response) {
        request.getSession();
        request.changeSessionId(); // session fixation protection

        SecurityContext context = contextHolder.createEmptyContext();
        context.setAuthentication(authentication);
        contextHolder.setContext(context);
        securityContextRepository.saveContext(context, request, response);
        csrfTokenRepository.saveToken(null, request, response); // new CSRF token after signing in
    }

    @GetMapping("/me")
    public MeResponse me(@AuthenticationPrincipal AuthUser principal) {
        User user = userService.findById(principal.id()).orElseThrow(UserNotFoundException::new);
        return me(user);
    }

    private MeResponse me(User user) {
        return MeResponse.of(user, userService.consentRequired(user), userService.emailVerificationRequired(user));
    }
}
