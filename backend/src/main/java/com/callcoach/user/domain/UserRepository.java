package com.callcoach.user.domain;

import org.springframework.data.repository.query.Param;
import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

public interface UserRepository extends JpaRepository<User, UUID> {

    /** {@code email} must already be normalised with {@link UserService#normalizeEmail(String)}. */
    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    /** {@code SELECT ... FOR UPDATE}: serialises per-user checks such as the daily interview quota. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select u from User u where u.id = :id")
    Optional<User> findByIdForUpdate(UUID id);

    /** Held until the transaction ends, so that two requests cannot both take the last guest place. */
    @Query(value = "SELECT cast(pg_advisory_xact_lock(hashtext('callcoach.guest')) AS text)", nativeQuery = true)
    String lockGuestCreation();

    long countByIsGuestTrueAndCreatedAtAfter(Instant since);

    @Query("select min(u.createdAt) from User u where u.isGuest = true and u.createdAt > :since")
    Instant oldestGuestSince(@Param("since") Instant since);
}
