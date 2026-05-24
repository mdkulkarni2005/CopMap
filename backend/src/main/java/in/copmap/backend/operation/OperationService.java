package in.copmap.backend.operation;

import in.copmap.backend.audit.AuditAction;
import in.copmap.backend.audit.AuditService;
import in.copmap.backend.notify.NotificationEvent;
import in.copmap.backend.notify.NotificationService;
import in.copmap.backend.users.User;
import in.copmap.backend.users.UserRepository;
import in.copmap.backend.users.StationRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Slf4j
@Service
@RequiredArgsConstructor
public class OperationService {

    private final OperationRepository operationRepository;
    private final OperationCheckpointRepository checkpointRepository;
    private final OperationOfficerRepository operationOfficerRepository;
    private final CheckpointOfficerRepository checkpointOfficerRepository;
    private final UserRepository userRepository;
    private final StationRepository stationRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ── CREATE OPERATION ──────────────────────────────────────────────────────

    @Transactional
    public Operation create(OperationController.CreateOperationRequest req, Jwt jwt) {
        User creator = userRepository.findByClerkUserId(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        var station = stationRepository.findById(req.stationId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Station not found"));

        if (!req.scheduledEnd().isAfter(req.scheduledStart())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scheduledEnd must be after scheduledStart");
        }

        Operation op = Operation.builder()
                .type(req.type())
                .name(req.name())
                .description(req.description())
                .station(station)
                .createdBy(creator)
                .scheduledStart(req.scheduledStart())
                .scheduledEnd(req.scheduledEnd())
                .area(req.area())
                .build();

        Operation saved = operationRepository.save(op);
        log.info("Operation created id={} type={} name='{}' by userId={}",
                saved.getId(), saved.getType(), saved.getName(), creator.getId());
        auditService.record(jwt, AuditAction.OPERATION_CREATED, "OPERATION", saved.getId(),
                "Created " + saved.getType() + " '" + saved.getName() + "'");
        return saved;
    }

    // ── READ ──────────────────────────────────────────────────────────────────

    public Operation getById(UUID id) {
        return operationRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Operation not found"));
    }

    public List<Operation> list(UUID stationId, OperationType type, OperationStatus status) {
        if (stationId != null && type != null) {
            return operationRepository.findByStationIdAndTypeOrderByScheduledStartDesc(stationId, type);
        }
        if (stationId != null && status != null) {
            return operationRepository.findByStationIdAndStatusOrderByScheduledStartDesc(stationId, status);
        }
        if (stationId != null) {
            return operationRepository.findByStationIdOrderByScheduledStartDesc(stationId);
        }
        if (type != null) {
            return operationRepository.findByTypeOrderByScheduledStartDesc(type);
        }
        if (status != null) {
            return operationRepository.findByStatusOrderByScheduledStartDesc(status);
        }
        return operationRepository.findAll(
                org.springframework.data.domain.Sort.by(
                        org.springframework.data.domain.Sort.Direction.DESC, "scheduledStart"));
    }

    // ── CHECKPOINTS ───────────────────────────────────────────────────────────

    @Transactional
    public OperationCheckpoint addCheckpoint(UUID operationId, OperationController.AddCheckpointRequest req) {
        Operation op = getById(operationId);
        if (op.getStatus() == OperationStatus.COMPLETED || op.getStatus() == OperationStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot add checkpoint to a " + op.getStatus() + " operation");
        }
        OperationCheckpoint cp = OperationCheckpoint.builder()
                .operation(op)
                .name(req.name())
                .location(req.location())
                .build();
        return checkpointRepository.save(cp);
    }

    public List<OperationCheckpoint> listCheckpoints(UUID operationId) {
        getById(operationId);
        return checkpointRepository.findByOperationId(operationId);
    }

    @Transactional
    public void removeCheckpoint(UUID checkpointId) {
        OperationCheckpoint cp = checkpointRepository.findById(checkpointId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Checkpoint not found"));
        checkpointRepository.delete(cp);
    }

    // ── OPERATION-LEVEL OFFICER ASSIGNMENT ───────────────────────────────────

    @Transactional
    public OperationOfficer assignOfficer(UUID operationId, OperationController.AssignOfficerRequest req) {
        Operation op = getById(operationId);
        if (op.getStatus() == OperationStatus.COMPLETED || op.getStatus() == OperationStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot assign officers to a " + op.getStatus() + " operation");
        }
        User officer = userRepository.findById(req.officerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Officer not found"));
        if (officer.getRole() != in.copmap.backend.users.Role.FIELD_OFFICER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only Field Officers can be assigned to an operation; this user is " + officer.getRole());
        }
        if (operationOfficerRepository.existsByOperationIdAndOfficerId(operationId, req.officerId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Officer already assigned to this operation");
        }
        return operationOfficerRepository.save(OperationOfficer.builder()
                .operation(op).officer(officer).inCharge(req.inCharge()).build());
    }

    // Field officer accepts their operation assignment
    @Transactional
    public OperationOfficer acceptAssignment(UUID operationId, Jwt jwt) {
        User user = userRepository.findByClerkUserId(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        OperationOfficer assignment = operationOfficerRepository
                .findByOperationIdAndOfficerId(operationId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not assigned to this operation"));
        if (assignment.isAccepted()) return assignment;
        assignment.setAccepted(true);
        assignment.setAcceptedAt(Instant.now());
        OperationOfficer saved = operationOfficerRepository.save(assignment);
        auditService.record(jwt, AuditAction.OPERATION_OFFICER_ACCEPTED, "OPERATION", operationId,
                user.getFullName() + " accepted the assignment");
        return saved;
    }

    @Transactional
    public void removeOfficer(UUID operationId, UUID officerId) {
        OperationOfficer assignment = operationOfficerRepository
                .findByOperationIdAndOfficerId(operationId, officerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assignment not found"));
        operationOfficerRepository.delete(assignment);
    }

    public List<OperationOfficer> listOfficers(UUID operationId) {
        getById(operationId);
        return operationOfficerRepository.findByOperationId(operationId);
    }

    // ── CHECKPOINT-LEVEL OFFICER ASSIGNMENT ──────────────────────────────────

    @Transactional
    public CheckpointOfficer assignToCheckpoint(UUID checkpointId, OperationController.AssignCheckpointOfficerRequest req) {
        OperationCheckpoint cp = checkpointRepository.findById(checkpointId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Checkpoint not found"));
        User officer = userRepository.findById(req.officerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Officer not found"));
        if (officer.getRole() != in.copmap.backend.users.Role.FIELD_OFFICER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only Field Officers can be posted to a checkpoint");
        }
        if (checkpointOfficerRepository.existsByCheckpointIdAndOfficerId(checkpointId, req.officerId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Officer already assigned to this checkpoint");
        }
        return checkpointOfficerRepository.save(CheckpointOfficer.builder()
                .checkpoint(cp).officer(officer).build());
    }

    public List<CheckpointOfficer> listCheckpointOfficers(UUID checkpointId) {
        return checkpointOfficerRepository.findByCheckpointId(checkpointId);
    }

    // ── STATUS TRANSITIONS ────────────────────────────────────────────────────

    @Transactional
    public Operation start(UUID id, Jwt jwt) {
        Operation op = getById(id);
        if (op.getStatus() != OperationStatus.PLANNED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only PLANNED operations can be started; current: " + op.getStatus());
        }
        op.setStatus(OperationStatus.ACTIVE);
        op.setActualStart(Instant.now());
        Operation saved = operationRepository.save(op);

        auditService.record(jwt, AuditAction.OPERATION_STARTED, "OPERATION", id, "Operation started");
        notifyAssigned(id,
                op.getType() + " started: " + op.getName(),
                "Your operation '" + op.getName() + "' is now ACTIVE.",
                NotificationEvent.EventCategory.OPERATION_STARTED);
        return saved;
    }

    // Load real User entities so @Async notification can read their fields
    // after this transaction closes (LAZY proxies would die in the new thread).
    private void notifyAssigned(UUID operationId, String title, String body,
                                NotificationEvent.EventCategory category) {
        List<UUID> officerIds = operationOfficerRepository.findByOperationId(operationId).stream()
                .map(oo -> oo.getOfficer().getId()).toList();
        List<User> officers = userRepository.findAllById(officerIds);
        notificationService.notify(new NotificationEvent(title, body, officers, category));
    }

    @Transactional
    public Operation complete(UUID id, String closureNotes, Jwt jwt) {
        Operation op = getById(id);
        if (op.getStatus() != OperationStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only ACTIVE operations can be completed; current: " + op.getStatus());
        }
        User closer = userRepository.findByClerkUserId(jwt.getSubject()).orElse(null);
        op.setStatus(OperationStatus.COMPLETED);
        op.setActualEnd(Instant.now());
        op.setClosureNotes(closureNotes);
        if (closer != null) op.setClosedByUserId(closer.getId());
        Operation saved = operationRepository.save(op);

        auditService.record(jwt, AuditAction.OPERATION_COMPLETED, "OPERATION", id,
                "Operation completed. Notes: " + (closureNotes == null ? "—" : closureNotes));
        notifyAssigned(id,
                op.getType() + " completed: " + op.getName(),
                "Operation '" + op.getName() + "' has been marked COMPLETED.",
                NotificationEvent.EventCategory.OPERATION_COMPLETED);
        return saved;
    }

    @Transactional
    public Operation cancel(UUID id, String closureNotes, Jwt jwt) {
        Operation op = getById(id);
        if (op.getStatus() == OperationStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot cancel a completed operation");
        }
        User closer = userRepository.findByClerkUserId(jwt.getSubject()).orElse(null);
        op.setStatus(OperationStatus.CANCELLED);
        op.setClosureNotes(closureNotes);
        if (closer != null) op.setClosedByUserId(closer.getId());
        Operation saved = operationRepository.save(op);

        auditService.record(jwt, AuditAction.OPERATION_CANCELLED, "OPERATION", id,
                "Operation cancelled. Reason: " + (closureNotes == null ? "—" : closureNotes));
        notifyAssigned(id,
                op.getType() + " cancelled: " + op.getName(),
                "Operation '" + op.getName() + "' has been CANCELLED. Stand down.",
                NotificationEvent.EventCategory.OPERATION_CANCELLED);
        return saved;
    }
}
