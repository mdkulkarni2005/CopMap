package in.copmap.backend.location;

import in.copmap.backend.patrol.PatrolOfficerRepository;
import in.copmap.backend.operation.OperationOfficerRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.RedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;

import java.time.Duration;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class LocationService {

    private final RedisTemplate<String, LocationUpdate> locationRedisTemplate;
    private final PatrolOfficerRepository patrolOfficerRepository;
    private final OperationOfficerRepository operationOfficerRepository;
    private final SimpMessagingTemplate messagingTemplate;   // pushes WS broadcasts

    // Location expires from Redis after 1 hour of no update
    private static final Duration LOCATION_TTL = Duration.ofHours(1);

    // Key pattern: copmap:location:officer:{uuid}
    private String key(UUID officerId) {
        return "copmap:location:officer:" + officerId;
    }

    // ── PUSH LOCATION ─────────────────────────────────────────────────────────

    public void push(LocationUpdate update) {
        // Validate the officer is actually assigned to the claimed context
        validateContext(update);

        locationRedisTemplate.opsForValue().set(key(update.officerId()), update, LOCATION_TTL);
        log.debug("Location updated officerId={} lat={} lng={}",
                update.officerId(), update.latitude(), update.longitude());

        // Broadcast to anyone watching this patrol/operation on the dashboard
        String topic = "/topic/locations/" + update.contextType().toLowerCase() + "/" + update.contextId();
        messagingTemplate.convertAndSend(topic, update);
    }

    // ── GET ONE OFFICER ───────────────────────────────────────────────────────

    public LocationUpdate getForOfficer(UUID officerId) {
        LocationUpdate loc = locationRedisTemplate.opsForValue().get(key(officerId));
        if (loc == null) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND,
                    "No recent location for officer " + officerId);
        }
        return loc;
    }

    // ── GET ALL OFFICERS ON A PATROL ──────────────────────────────────────────

    public List<LocationUpdate> getForPatrol(UUID patrolId) {
        // Find all officers assigned to this patrol, then fetch each one's Redis entry
        return patrolOfficerRepository.findByPatrolId(patrolId).stream()
                .map(po -> locationRedisTemplate.opsForValue().get(key(po.getOfficer().getId())))
                .filter(loc -> loc != null)           // skip officers who haven't pushed location
                .toList();
    }

    // ── GET ALL OFFICERS ON AN OPERATION ─────────────────────────────────────

    public List<LocationUpdate> getForOperation(UUID operationId) {
        return operationOfficerRepository.findByOperationId(operationId).stream()
                .map(oo -> locationRedisTemplate.opsForValue().get(key(oo.getOfficer().getId())))
                .filter(loc -> loc != null)
                .toList();
    }

    // ── VALIDATE OFFICER IS ASSIGNED TO THE CLAIMED CONTEXT ──────────────────

    private void validateContext(LocationUpdate update) {
        if ("PATROL".equals(update.contextType())) {
            if (!patrolOfficerRepository.existsByPatrolIdAndOfficerId(
                    update.contextId(), update.officerId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Officer is not assigned to this patrol");
            }
        } else if ("OPERATION".equals(update.contextType())) {
            if (!operationOfficerRepository.existsByOperationIdAndOfficerId(
                    update.contextId(), update.officerId())) {
                throw new ResponseStatusException(HttpStatus.FORBIDDEN,
                        "Officer is not assigned to this operation");
            }
        } else {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "contextType must be PATROL or OPERATION");
        }
    }
}
