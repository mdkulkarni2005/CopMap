package in.copmap.backend.patrol;

import in.copmap.backend.users.User;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(
    name = "patrol_officers",
    // An officer can only appear once per patrol
    uniqueConstraints = @UniqueConstraint(columnNames = {"patrol_id", "officer_id"})
)
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class PatrolOfficer {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Which patrol this assignment belongs to
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "patrol_id", nullable = false)
    private Patrol patrol;

    // Which officer is assigned
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "officer_id", nullable = false)
    private User officer;

    // True if this officer is the patrol leader (in-charge)
    @Column(nullable = false)
    @Builder.Default
    private boolean leader = false;

    // True once the field officer has confirmed they will report for this
    // duty. Drives the "accept" workflow on the officer's dashboard.
    @Column(nullable = false, columnDefinition = "boolean default false")
    @Builder.Default
    private boolean accepted = false;

    // When they accepted (audit / SLA visibility)
    private Instant acceptedAt;

    @CreationTimestamp
    @Column(updatable = false)
    private Instant assignedAt;
}
