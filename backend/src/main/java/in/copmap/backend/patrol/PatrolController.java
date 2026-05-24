package in.copmap.backend.patrol;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/patrols")
@RequiredArgsConstructor
public class PatrolController {

    private final PatrolService patrolService;

    // ── CREATE ────────────────────────────────────────────────────────────────

    // POST /api/patrols
    // Body: { "name": "Night Patrol", "stationId": "...", "scheduledStart": "...", "scheduledEnd": "...", "notes": "..." }
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)        // returns 201 instead of 200
    public PatrolResponse create(
            @RequestBody CreatePatrolRequest req,
            @AuthenticationPrincipal Jwt jwt   // Spring injects the verified JWT
    ) {
        return PatrolResponse.from(patrolService.create(req, jwt));
    }

    // ── LIST + GET ────────────────────────────────────────────────────────────

    // GET /api/patrols?stationId=...&status=ACTIVE
    @GetMapping
    public List<PatrolResponse> list(
            @RequestParam(required = false) UUID stationId,
            @RequestParam(required = false) PatrolStatus status
    ) {
        return patrolService.list(stationId, status)
                .stream().map(PatrolResponse::from).toList();
    }

    // GET /api/patrols/{id}
    @GetMapping("/{id}")
    public PatrolResponse getById(@PathVariable UUID id) {
        return PatrolResponse.from(patrolService.getById(id));
    }

    // ── OFFICER ASSIGNMENT ────────────────────────────────────────────────────

    // POST /api/patrols/{id}/officers
    // Body: { "officerId": "...", "leader": true }
    @PostMapping("/{id}/officers")
    @ResponseStatus(HttpStatus.CREATED)
    public OfficerAssignmentResponse assignOfficer(
            @PathVariable UUID id,
            @RequestBody AssignOfficerRequest req
    ) {
        return OfficerAssignmentResponse.from(patrolService.assignOfficer(id, req));
    }

    // GET /api/patrols/{id}/officers
    @GetMapping("/{id}/officers")
    public List<OfficerAssignmentResponse> listOfficers(@PathVariable UUID id) {
        return patrolService.listOfficers(id)
                .stream().map(OfficerAssignmentResponse::from).toList();
    }

    // POST /api/patrols/{id}/officers/accept  — accept my own assignment
    @PostMapping("/{id}/officers/accept")
    public OfficerAssignmentResponse acceptAssignment(
            @PathVariable UUID id, @AuthenticationPrincipal Jwt jwt
    ) {
        return OfficerAssignmentResponse.from(patrolService.acceptAssignment(id, jwt));
    }

    // DELETE /api/patrols/{id}/officers/{officerId}
    @DeleteMapping("/{id}/officers/{officerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)    // 204: success but no body
    public void removeOfficer(@PathVariable UUID id, @PathVariable UUID officerId) {
        patrolService.removeOfficer(id, officerId);
    }

    // ── STATUS TRANSITIONS ────────────────────────────────────────────────────

    // POST /api/patrols/{id}/start
    @PostMapping("/{id}/start")
    public PatrolResponse start(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return PatrolResponse.from(patrolService.start(id, jwt));
    }

    // POST /api/patrols/{id}/complete  — body: { "closureNotes": "..." } (optional)
    @PostMapping("/{id}/complete")
    public PatrolResponse complete(
            @PathVariable UUID id,
            @RequestBody(required = false) ClosureRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String notes = req == null ? null : req.closureNotes();
        return PatrolResponse.from(patrolService.complete(id, notes, jwt));
    }

    // POST /api/patrols/{id}/cancel  — body: { "closureNotes": "reason" } (optional)
    @PostMapping("/{id}/cancel")
    public PatrolResponse cancel(
            @PathVariable UUID id,
            @RequestBody(required = false) ClosureRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String notes = req == null ? null : req.closureNotes();
        return PatrolResponse.from(patrolService.cancel(id, notes, jwt));
    }

    public record ClosureRequest(String closureNotes) {}

    // ── REQUEST / RESPONSE RECORDS ────────────────────────────────────────────

    // Java records are immutable DTOs — Spring auto-deserialises JSON into them
    public record CreatePatrolRequest(
            String name,
            UUID stationId,
            Instant scheduledStart,
            Instant scheduledEnd,
            String notes           // optional
    ) {}

    public record AssignOfficerRequest(
            UUID officerId,
            boolean leader
    ) {}

    // We never return JPA entities directly — always convert to a safe DTO
    public record PatrolResponse(
            UUID id,
            String name,
            UUID stationId,
            String stationName,
            UUID createdById,
            PatrolStatus status,
            Instant scheduledStart,
            Instant scheduledEnd,
            Instant actualStart,
            Instant actualEnd,
            String notes,
            String closureNotes,
            UUID closedByUserId,
            Instant createdAt
    ) {
        static PatrolResponse from(Patrol p) {
            return new PatrolResponse(
                    p.getId(),
                    p.getName(),
                    p.getStation().getId(),
                    p.getStation().getName(),
                    p.getCreatedBy().getId(),
                    p.getStatus(),
                    p.getScheduledStart(),
                    p.getScheduledEnd(),
                    p.getActualStart(),
                    p.getActualEnd(),
                    p.getNotes(),
                    p.getClosureNotes(),
                    p.getClosedByUserId(),
                    p.getCreatedAt()
            );
        }
    }

    public record OfficerAssignmentResponse(
            UUID id,
            UUID patrolId,
            UUID officerId,
            String officerName,
            boolean leader,
            boolean accepted,
            Instant acceptedAt,
            Instant assignedAt
    ) {
        static OfficerAssignmentResponse from(PatrolOfficer po) {
            return new OfficerAssignmentResponse(
                    po.getId(),
                    po.getPatrol().getId(),
                    po.getOfficer().getId(),
                    po.getOfficer().getFullName(),
                    po.isLeader(),
                    po.isAccepted(),
                    po.getAcceptedAt(),
                    po.getAssignedAt()
            );
        }
    }
}
