package in.copmap.backend.operation;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "operation_checkpoints")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OperationCheckpoint {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Which operation this checkpoint belongs to
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "operation_id", nullable = false)
    private Operation operation;

    // Name of the post/location, e.g. "Gate 1", "NH4 Junction", "North Entry"
    @Column(nullable = false, length = 200)
    private String name;

    // Optional free-text location description
    @Column(length = 500)
    private String location;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant createdAt;
}
