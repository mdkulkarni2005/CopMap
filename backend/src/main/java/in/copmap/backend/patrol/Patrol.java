package in.copmap.backend.patrol;

import in.copmap.backend.users.Station;
import in.copmap.backend.users.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "patrols")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Patrol {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Human-readable name like "Night Patrol – Sector 4"
    @Column(nullable = false, length = 300)
    private String name;

    // Which police station owns this patrol
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "station_id", nullable = false)
    private Station station;

    // Who created/planned this patrol
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    // Current state machine: PLANNED → ACTIVE → COMPLETED / CANCELLED
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private PatrolStatus status = PatrolStatus.PLANNED;

    // When the patrol is scheduled to begin and end
    @Column(nullable = false)
    private Instant scheduledStart;

    @Column(nullable = false)
    private Instant scheduledEnd;

    // Filled in when an officer clicks "Start" and "Complete"
    private Instant actualStart;
    private Instant actualEnd;

    // Optional free-text notes (route, special instructions, etc.)
    @Column(length = 1000)
    private String notes;

    // Filled when the patrol is completed or cancelled — summary of what happened
    @Column(length = 1000)
    private String closureNotes;

    // Who actually clicked "complete" / "cancel"
    private UUID closedByUserId;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;
}
