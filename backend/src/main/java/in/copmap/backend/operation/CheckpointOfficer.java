package in.copmap.backend.operation;

import in.copmap.backend.users.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

// Officer assigned to a specific checkpoint within an operation
@Entity
@Table(
    name = "checkpoint_officers",
    uniqueConstraints = @UniqueConstraint(columnNames = {"checkpoint_id", "officer_id"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class CheckpointOfficer {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "checkpoint_id", nullable = false)
    private OperationCheckpoint checkpoint;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "officer_id", nullable = false)
    private User officer;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant assignedAt;
}
