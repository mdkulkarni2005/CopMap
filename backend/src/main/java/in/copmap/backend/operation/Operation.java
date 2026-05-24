package in.copmap.backend.operation;

import in.copmap.backend.users.Station;
import in.copmap.backend.users.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "operations")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Operation {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // BANDOBAST or NAKABANDI — stored as text in DB
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OperationType type;

    // Human-readable name, e.g. "Election Duty – Ward 7" or "NH4 Nakabandi"
    @Column(nullable = false, length = 300)
    private String name;

    // Brief description of the operation objective
    @Column(length = 1000)
    private String description;

    // Which station is running this operation
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "station_id", nullable = false)
    private Station station;

    // Who created / planned this operation
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by", nullable = false)
    private User createdBy;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private OperationStatus status = OperationStatus.PLANNED;

    @Column(nullable = false)
    private Instant scheduledStart;

    @Column(nullable = false)
    private Instant scheduledEnd;

    // Filled when operation actually starts / ends
    private Instant actualStart;
    private Instant actualEnd;

    // Area / location description (e.g. "Pune Municipal Corporation area")
    @Column(length = 500)
    private String area;

    // Closure summary written when operation ends (complete or cancel)
    @Column(length = 1000)
    private String closureNotes;

    // Who clicked complete / cancel
    private UUID closedByUserId;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    private Instant updatedAt;
}
