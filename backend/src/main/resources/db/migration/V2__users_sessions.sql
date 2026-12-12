-- Phase 2: user accounts (ARCHITECTURE §6) and server-side sessions (D4).

CREATE TABLE users (
    id                    uuid        PRIMARY KEY DEFAULT uuidv7(),
    email                 text        NOT NULL CHECK (email = lower(email) AND length(email) BETWEEN 3 AND 254),
    password_hash         text        NOT NULL,
    display_name          text        NOT NULL CHECK (length(display_name) BETWEEN 1 AND 60),
    role                  text        NOT NULL DEFAULT 'USER' CHECK (role IN ('USER', 'ADMIN')),
    consent_version       text,                                    -- FR-2
    consented_at          timestamptz,
    daily_interview_limit int         NOT NULL DEFAULT 3 CHECK (daily_interview_limit >= 0),  -- protects the free LLM quota
    created_at            timestamptz NOT NULL DEFAULT now(),
    updated_at            timestamptz NOT NULL DEFAULT now(),
    CHECK ((consent_version IS NULL) = (consented_at IS NULL))
);

CREATE UNIQUE INDEX users_email_uq ON users (email);

-- Spring Session JDBC standard schema for PostgreSQL (copied from spring-session-jdbc 4.2.0,
-- org/springframework/session/jdbc/schema-postgresql.sql). Flyway owns it, so Spring's own
-- schema initialisation is turned off in application.yml.
CREATE TABLE spring_session (
    primary_id            char(36)     NOT NULL,
    session_id            char(36)     NOT NULL,
    creation_time         bigint       NOT NULL,
    last_access_time      bigint       NOT NULL,
    max_inactive_interval int          NOT NULL,
    expiry_time           bigint       NOT NULL,
    principal_name        varchar(100),
    CONSTRAINT spring_session_pk PRIMARY KEY (primary_id)
);

CREATE UNIQUE INDEX spring_session_ix1 ON spring_session (session_id);
CREATE INDEX spring_session_ix2 ON spring_session (expiry_time);
CREATE INDEX spring_session_ix3 ON spring_session (principal_name);

CREATE TABLE spring_session_attributes (
    session_primary_id char(36)     NOT NULL,
    attribute_name     varchar(200) NOT NULL,
    attribute_bytes    bytea        NOT NULL,
    CONSTRAINT spring_session_attributes_pk PRIMARY KEY (session_primary_id, attribute_name),
    CONSTRAINT spring_session_attributes_fk FOREIGN KEY (session_primary_id)
        REFERENCES spring_session (primary_id) ON DELETE CASCADE
);
