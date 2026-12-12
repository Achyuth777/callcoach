package com.callcoach.auth;

import java.util.UUID;

/** Event, published inside the deleting transaction: listen after commit. */
public record AccountDeleted(UUID userId) {
}
