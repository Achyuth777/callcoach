package com.callcoach.interview.domain;

import java.time.Instant;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import jakarta.persistence.LockModeType;

/** Every lookup is scoped to the owner, so another user's interview is simply not found. */
public interface InterviewRepository extends JpaRepository<Interview, UUID> {

    Optional<Interview> findByIdAndUserId(UUID id, UUID userId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select i from Interview i where i.id = :id and i.userId = :userId")
    Optional<Interview> findOwnedForUpdate(UUID id, UUID userId);

    Page<Interview> findByUserId(UUID userId, Pageable pageable);

    Page<Interview> findByUserIdAndType(UUID userId, InterviewType type, Pageable pageable);

    long countByUserIdAndCreatedAtGreaterThanEqual(UUID userId, Instant since);
}
