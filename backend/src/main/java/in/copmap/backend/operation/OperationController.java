package in.copmap.backend.operation;

import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/operations")
@RequiredArgsConstructor
public class OperationController {

    private final OperationService operationService;

    // ── OPERATION CRUD ────────────────────────────────────────────────────────

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OperationResponse create(
            @RequestBody CreateOperationRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        return OperationResponse.from(operationService.create(req, jwt));
    }

    @GetMapping
    public List<OperationResponse> list(
            @RequestParam(required = false) UUID stationId,
            @RequestParam(required = false) OperationType type,
            @RequestParam(required = false) OperationStatus status
    ) {
        return operationService.list(stationId, type, status)
                .stream().map(OperationResponse::from).toList();
    }

    @GetMapping("/{id}")
    public OperationResponse getById(@PathVariable UUID id) {
        return OperationResponse.from(operationService.getById(id));
    }

    // ── STATUS TRANSITIONS ────────────────────────────────────────────────────

    @PostMapping("/{id}/start")
    public OperationResponse start(@PathVariable UUID id, @AuthenticationPrincipal Jwt jwt) {
        return OperationResponse.from(operationService.start(id, jwt));
    }

    @PostMapping("/{id}/complete")
    public OperationResponse complete(
            @PathVariable UUID id,
            @RequestBody(required = false) ClosureRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String notes = req == null ? null : req.closureNotes();
        return OperationResponse.from(operationService.complete(id, notes, jwt));
    }

    @PostMapping("/{id}/cancel")
    public OperationResponse cancel(
            @PathVariable UUID id,
            @RequestBody(required = false) ClosureRequest req,
            @AuthenticationPrincipal Jwt jwt
    ) {
        String notes = req == null ? null : req.closureNotes();
        return OperationResponse.from(operationService.cancel(id, notes, jwt));
    }

    public record ClosureRequest(String closureNotes) {}

    // ── CHECKPOINTS ───────────────────────────────────────────────────────────

    @PostMapping("/{id}/checkpoints")
    @ResponseStatus(HttpStatus.CREATED)
    public CheckpointResponse addCheckpoint(
            @PathVariable UUID id,
            @RequestBody AddCheckpointRequest req
    ) {
        return CheckpointResponse.from(operationService.addCheckpoint(id, req));
    }

    @GetMapping("/{id}/checkpoints")
    public List<CheckpointResponse> listCheckpoints(@PathVariable UUID id) {
        return operationService.listCheckpoints(id)
                .stream().map(CheckpointResponse::from).toList();
    }

    @DeleteMapping("/checkpoints/{checkpointId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeCheckpoint(@PathVariable UUID checkpointId) {
        operationService.removeCheckpoint(checkpointId);
    }

    // Assign officer to a checkpoint
    @PostMapping("/checkpoints/{checkpointId}/officers")
    @ResponseStatus(HttpStatus.CREATED)
    public CheckpointOfficerResponse assignToCheckpoint(
            @PathVariable UUID checkpointId,
            @RequestBody AssignCheckpointOfficerRequest req
    ) {
        return CheckpointOfficerResponse.from(operationService.assignToCheckpoint(checkpointId, req));
    }

    @GetMapping("/checkpoints/{checkpointId}/officers")
    public List<CheckpointOfficerResponse> listCheckpointOfficers(@PathVariable UUID checkpointId) {
        return operationService.listCheckpointOfficers(checkpointId)
                .stream().map(CheckpointOfficerResponse::from).toList();
    }

    // ── OPERATION-LEVEL OFFICERS ──────────────────────────────────────────────

    @PostMapping("/{id}/officers")
    @ResponseStatus(HttpStatus.CREATED)
    public OperationOfficerResponse assignOfficer(
            @PathVariable UUID id,
            @RequestBody AssignOfficerRequest req
    ) {
        return OperationOfficerResponse.from(operationService.assignOfficer(id, req));
    }

    @GetMapping("/{id}/officers")
    public List<OperationOfficerResponse> listOfficers(@PathVariable UUID id) {
        return operationService.listOfficers(id)
                .stream().map(OperationOfficerResponse::from).toList();
    }

    @PostMapping("/{id}/officers/accept")
    public OperationOfficerResponse acceptAssignment(
            @PathVariable UUID id, @AuthenticationPrincipal Jwt jwt
    ) {
        return OperationOfficerResponse.from(operationService.acceptAssignment(id, jwt));
    }

    @DeleteMapping("/{id}/officers/{officerId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void removeOfficer(@PathVariable UUID id, @PathVariable UUID officerId) {
        operationService.removeOfficer(id, officerId);
    }

    // ── REQUEST / RESPONSE RECORDS ────────────────────────────────────────────

    public record CreateOperationRequest(
            OperationType type,
            String name,
            String description,
            UUID stationId,
            Instant scheduledStart,
            Instant scheduledEnd,
            String area
    ) {}

    public record AddCheckpointRequest(String name, String location) {}

    public record AssignOfficerRequest(UUID officerId, boolean inCharge) {}

    public record AssignCheckpointOfficerRequest(UUID officerId) {}

    public record OperationResponse(
            UUID id,
            OperationType type,
            String name,
            String description,
            UUID stationId,
            String stationName,
            UUID createdById,
            OperationStatus status,
            Instant scheduledStart,
            Instant scheduledEnd,
            Instant actualStart,
            Instant actualEnd,
            String area,
            String closureNotes,
            UUID closedByUserId,
            Instant createdAt
    ) {
        static OperationResponse from(Operation o) {
            return new OperationResponse(
                    o.getId(), o.getType(), o.getName(), o.getDescription(),
                    o.getStation().getId(), o.getStation().getName(),
                    o.getCreatedBy().getId(), o.getStatus(),
                    o.getScheduledStart(), o.getScheduledEnd(),
                    o.getActualStart(), o.getActualEnd(),
                    o.getArea(),
                    o.getClosureNotes(), o.getClosedByUserId(),
                    o.getCreatedAt()
            );
        }
    }

    public record CheckpointResponse(
            UUID id, UUID operationId, String name, String location, Instant createdAt
    ) {
        static CheckpointResponse from(OperationCheckpoint cp) {
            return new CheckpointResponse(
                    cp.getId(), cp.getOperation().getId(),
                    cp.getName(), cp.getLocation(), cp.getCreatedAt()
            );
        }
    }

    public record OperationOfficerResponse(
            UUID id, UUID operationId, UUID officerId, String officerName,
            boolean inCharge, boolean accepted, Instant acceptedAt, Instant assignedAt
    ) {
        static OperationOfficerResponse from(OperationOfficer oo) {
            return new OperationOfficerResponse(
                    oo.getId(), oo.getOperation().getId(),
                    oo.getOfficer().getId(), oo.getOfficer().getFullName(),
                    oo.isInCharge(), oo.isAccepted(), oo.getAcceptedAt(), oo.getAssignedAt()
            );
        }
    }

    public record CheckpointOfficerResponse(
            UUID id, UUID checkpointId, UUID officerId, String officerName, Instant assignedAt
    ) {
        static CheckpointOfficerResponse from(CheckpointOfficer co) {
            return new CheckpointOfficerResponse(
                    co.getId(), co.getCheckpoint().getId(),
                    co.getOfficer().getId(), co.getOfficer().getFullName(),
                    co.getAssignedAt()
            );
        }
    }
}
