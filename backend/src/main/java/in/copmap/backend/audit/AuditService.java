package in.copmap.backend.audit;

import in.copmap.backend.users.User;
import in.copmap.backend.users.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class AuditService {

    private final AuditRepository auditRepository;
    private final UserRepository userRepository;

    // Resolve the calling user from the JWT, then record an event.
    @Transactional
    public void record(Jwt jwt, AuditAction action, String entityType, UUID entityId, String details) {
        User actor = userRepository.findByClerkUserId(jwt.getSubject()).orElse(null);
        UUID actorId = actor != null ? actor.getId() : null;
        String actorName = actor != null ? actor.getFullName() : "unknown";
        recordRaw(actorId, actorName, action, entityType, entityId, details);
    }

    // For internal system actions where there's no JWT context
    @Transactional
    public void recordRaw(UUID actorUserId, String actorName, AuditAction action,
                          String entityType, UUID entityId, String details) {
        AuditEvent event = AuditEvent.builder()
                .actorUserId(actorUserId)
                .actorName(actorName)
                .action(action)
                .entityType(entityType)
                .entityId(entityId)
                .details(details)
                .build();
        auditRepository.save(event);
        log.debug("AUDIT [{}] actor={} entity={}/{} details={}",
                action, actorName, entityType, entityId, details);
    }

    public List<AuditEvent> historyFor(String entityType, UUID entityId) {
        return auditRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc(entityType, entityId);
    }

    public List<AuditEvent> historyByActor(UUID actorUserId) {
        return auditRepository.findByActorUserIdOrderByCreatedAtDesc(actorUserId);
    }
}
