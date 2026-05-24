package in.copmap.backend.audit;

import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/audit")
@RequiredArgsConstructor
public class AuditController {

    private final AuditService auditService;

    // GET /api/audit/entity/PATROL/{id}     → audit history of a specific patrol
    // GET /api/audit/entity/OPERATION/{id}  → audit history of a specific operation
    @GetMapping("/entity/{entityType}/{entityId}")
    public List<AuditEventResponse> historyForEntity(
            @PathVariable String entityType,
            @PathVariable UUID entityId
    ) {
        return auditService.historyFor(entityType, entityId)
                .stream().map(AuditEventResponse::from).toList();
    }

    // GET /api/audit/actor/{userId} → everything one officer has done
    @GetMapping("/actor/{userId}")
    public List<AuditEventResponse> historyByActor(@PathVariable UUID userId) {
        return auditService.historyByActor(userId)
                .stream().map(AuditEventResponse::from).toList();
    }

    public record AuditEventResponse(
            UUID id,
            UUID actorUserId,
            String actorName,
            AuditAction action,
            String entityType,
            UUID entityId,
            String details,
            Instant createdAt
    ) {
        static AuditEventResponse from(AuditEvent e) {
            return new AuditEventResponse(
                    e.getId(), e.getActorUserId(), e.getActorName(),
                    e.getAction(), e.getEntityType(), e.getEntityId(),
                    e.getDetails(), e.getCreatedAt()
            );
        }
    }
}
