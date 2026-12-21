package com.callcoach.auth;

import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.ProviderManager;
import org.springframework.security.authentication.dao.DaoAuthenticationProvider;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configurers.AbstractHttpConfigurer;
import org.springframework.security.core.userdetails.UserDetailsService;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.logout.HttpStatusReturningLogoutSuccessHandler;
import org.springframework.security.web.context.HttpSessionSecurityContextRepository;
import org.springframework.security.web.context.SecurityContextRepository;
import org.springframework.security.web.csrf.CsrfFilter;
import org.springframework.security.web.csrf.CsrfTokenRepository;
import org.springframework.security.web.csrf.HttpSessionCsrfTokenRepository;
import org.springframework.security.web.header.writers.ReferrerPolicyHeaderWriter.ReferrerPolicy;
import org.springframework.web.servlet.HandlerExceptionResolver;

import com.callcoach.common.config.CorsProperties;

import jakarta.servlet.http.HttpSession;

/**
 * Session-based security for the JSON API (ARCHITECTURE §8, decision D4).
 *
 * <ul>
 *   <li>Login is a JSON endpoint ({@code AuthController}); the session id is rotated on login.</li>
 *   <li>Sessions live in PostgreSQL (Spring Session JDBC); the cookie is HttpOnly, SameSite=Lax, Secure.</li>
 *   <li>CSRF is required on every state-changing request; the SPA gets the token from {@code GET /auth/csrf}.</li>
 *   <li>Security errors are rendered by {@code GlobalExceptionHandler} as Problem Details, like all other errors.</li>
 * </ul>
 */
@Configuration
public class SecurityConfig {

    @Bean
    PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    AuthenticationManager authenticationManager(UserDetailsService userDetailsService, PasswordEncoder passwordEncoder) {
        DaoAuthenticationProvider provider = new DaoAuthenticationProvider(userDetailsService);
        provider.setPasswordEncoder(passwordEncoder);
        return new ProviderManager(provider);
    }

    @Bean
    SecurityContextRepository securityContextRepository() {
        return new HttpSessionSecurityContextRepository();
    }

    @Bean
    CsrfTokenRepository csrfTokenRepository() {
        return new HttpSessionCsrfTokenRepository();
    }

    @Bean
    SecurityFilterChain securityFilterChain(
            HttpSecurity http,
            SecurityContextRepository securityContextRepository,
            CsrfTokenRepository csrfTokenRepository,
            AuthProperties authProperties,
            CorsProperties corsProperties,
            ApplicationEventPublisher events,
            @Qualifier("handlerExceptionResolver") HandlerExceptionResolver exceptionResolver) throws Exception {
        http
                .cors(cors -> cors.configurationSource(CorsPolicy.source(corsProperties)))
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers(HttpMethod.GET, AuthRateLimitFilter.CSRF_PATH).permitAll()
                        .requestMatchers(HttpMethod.POST, AuthRateLimitFilter.LOGIN_PATH, AuthRateLimitFilter.REGISTER_PATH,
                                AuthRateLimitFilter.FORGOT_PATH, AuthRateLimitFilter.RESET_PATH,
                                AuthRateLimitFilter.VERIFY_PATH, AuthRateLimitFilter.GUEST_PATH)
                        .permitAll()
                        .requestMatchers("/actuator/health", "/error").permitAll()
                        // The handshake interceptor requires a session or a one-time ticket.
                        .requestMatchers(HttpMethod.GET, "/api/v1/interviews/*/live").permitAll()
                        .requestMatchers("/api/v1/admin/**").hasRole("ADMIN")
                        .anyRequest().authenticated())
                .csrf(csrf -> csrf.csrfTokenRepository(csrfTokenRepository))
                .securityContext(context -> context.securityContextRepository(securityContextRepository))
                .exceptionHandling(errors -> errors
                        .authenticationEntryPoint((request, response, ex) ->
                                exceptionResolver.resolveException(request, response, null, ex))
                        .accessDeniedHandler((request, response, ex) ->
                                exceptionResolver.resolveException(request, response, null, ex)))
                .logout(logout -> logout
                        .logoutUrl("/api/v1/auth/logout")
                        .addLogoutHandler((request, response, authentication) -> {
                            HttpSession session = request.getSession(false);
                            if (session != null) {
                                events.publishEvent(new SignedOut(session.getId()));
                            }
                        })
                        .logoutSuccessHandler(new HttpStatusReturningLogoutSuccessHandler(HttpStatus.NO_CONTENT)))
                .headers(headers -> headers // JSON only: a browser never has to load or frame anything from here
                        .contentSecurityPolicy(csp -> csp.policyDirectives("default-src 'none'; frame-ancestors 'none'"))
                        .referrerPolicy(referrer -> referrer.policy(ReferrerPolicy.NO_REFERRER)))
                .httpBasic(AbstractHttpConfigurer::disable)
                .formLogin(AbstractHttpConfigurer::disable)
                .requestCache(AbstractHttpConfigurer::disable)
                .addFilterBefore(new AuthRateLimitFilter(authProperties, exceptionResolver), CsrfFilter.class);
        return http.build();
    }
}
