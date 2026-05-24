package in.copmap.backend.location;

import java.time.Instant;
import java.util.UUID;

// Stored in Redis as JSON. Represents an officer's last known position.
public record LocationUpdate(
        UUID officerId,
        double latitude,
        double longitude,
        Double accuracy,        // GPS accuracy in metres, nullable
        String contextType,     // "PATROL" or "OPERATION"
        UUID contextId,         // patrolId or operationId
        Instant recordedAt      // when the officer's device captured this fix
) {}
