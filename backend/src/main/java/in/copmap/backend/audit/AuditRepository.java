package in.copmap.backend.audit;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.UUID;

@Repository
public interface AuditRepository extends JpaRepository<AuditEvent, UUID> {
    // Full history of one entity (e.g. all events on a patrol)
    List<AuditEvent> findByEntityTypeAndEntityIdOrderByCreatedAtDesc(String entityType, UUID entityId);

    // Everything one user has done
    List<AuditEvent> findByActorUserIdOrderByCreatedAtDesc(UUID actorUserId);
}
