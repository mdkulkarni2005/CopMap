package in.copmap.backend.audit;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "audit_events",
    indexes = {
        @Index(name = "idx_audit_entity", columnList = "entityType,entityId"),
        @Index(name = "idx_audit_actor", columnList = "actorUserId")
    }
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AuditEvent {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // WHO did it (clerk-synced internal user id)
    @Column(nullable = false)
    private UUID actorUserId;

    // Human-readable actor name at time of event (immutable history)
    @Column(length = 200)
    private String actorName;

    // WHAT happened, e.g. PATROL_CREATED, OFFICER_ASSIGNED, OPERATION_COMPLETED
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 50)
    private AuditAction action;

    // WHICH entity, e.g. "PATROL", "OPERATION", "PATROL_OFFICER"
    @Column(nullable = false, length = 50)
    private String entityType;

    // The id of that entity
    @Column(nullable = false)
    private UUID entityId;

    // Free-text description / JSON-ish details
    @Column(length = 1000)
    private String details;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;
}
