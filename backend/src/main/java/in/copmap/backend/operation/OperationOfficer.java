package in.copmap.backend.operation;

import in.copmap.backend.users.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

// Officer assigned to the entire operation (not to a specific checkpoint)
@Entity
@Table(
    name = "operation_officers",
    uniqueConstraints = @UniqueConstraint(columnNames = {"operation_id", "officer_id"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OperationOfficer {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operation_id", nullable = false)
    private Operation operation;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "officer_id", nullable = false)
    private User officer;

    // True if this officer is the overall in-charge of the operation
    @Column(nullable = false)
    @Builder.Default
    private boolean inCharge = false;

    // Field officer's "I'll report" acknowledgement
    @Column(nullable = false, columnDefinition = "boolean default false")
    @Builder.Default
    private boolean accepted = false;

    private Instant acceptedAt;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant assignedAt;
}
