package in.copmap.backend.patrol;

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
public class PatrolService {

    private final PatrolRepository patrolRepository;
    private final PatrolOfficerRepository patrolOfficerRepository;
    private final UserRepository userRepository;
    private final StationRepository stationRepository;
    private final NotificationService notificationService;
    private final AuditService auditService;

    // ── CREATE ────────────────────────────────────────────────────────────────

    @Transactional
    public Patrol create(PatrolController.CreatePatrolRequest req, Jwt jwt) {
        // Look up the calling user (who is creating the patrol)
        User creator = userRepository.findByClerkUserId(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));

        // Look up the station
        var station = stationRepository.findById(req.stationId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Station not found"));

        // Validate time range
        if (!req.scheduledEnd().isAfter(req.scheduledStart())) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "scheduledEnd must be after scheduledStart");
        }

        Patrol patrol = Patrol.builder()
                .name(req.name())
                .station(station)
                .createdBy(creator)
                .scheduledStart(req.scheduledStart())
                .scheduledEnd(req.scheduledEnd())
                .notes(req.notes())
                .build();

        Patrol saved = patrolRepository.save(patrol);
        log.info("Patrol created id={} name='{}' by userId={}", saved.getId(), saved.getName(), creator.getId());
        auditService.record(jwt, AuditAction.PATROL_CREATED, "PATROL", saved.getId(),
                "Created patrol '" + saved.getName() + "'");
        return saved;
    }

    // ── READ ──────────────────────────────────────────────────────────────────

    public Patrol getById(UUID id) {
        return patrolRepository.findById(id)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Patrol not found"));
    }

    public List<Patrol> list(UUID stationId, PatrolStatus status) {
        if (stationId != null && status != null) {
            return patrolRepository.findByStationIdAndStatusOrderByScheduledStartDesc(stationId, status);
        }
        if (stationId != null) {
            return patrolRepository.findByStationIdOrderByScheduledStartDesc(stationId);
        }
        if (status != null) {
            return patrolRepository.findByStatusOrderByScheduledStartDesc(status);
        }
        // No filter: return everything ordered by newest first
        return patrolRepository.findAll(
                org.springframework.data.domain.Sort.by(
                        org.springframework.data.domain.Sort.Direction.DESC, "scheduledStart"));
    }

    // ── OFFICER ASSIGNMENT ────────────────────────────────────────────────────

    @Transactional
    public PatrolOfficer assignOfficer(UUID patrolId, PatrolController.AssignOfficerRequest req) {
        Patrol patrol = getById(patrolId);

        // Can only assign officers to patrols that haven't ended
        if (patrol.getStatus() == PatrolStatus.COMPLETED || patrol.getStatus() == PatrolStatus.CANCELLED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Cannot assign officers to a " + patrol.getStatus() + " patrol");
        }

        User officer = userRepository.findById(req.officerId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.BAD_REQUEST, "Officer not found"));

        // Only Field Officers can be deployed on a patrol — Station Officers plan,
        // Supervisors oversee. Enforced server-side so it can't be bypassed.
        if (officer.getRole() != in.copmap.backend.users.Role.FIELD_OFFICER) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only Field Officers can be assigned to a patrol; this user is " + officer.getRole());
        }

        // Prevent duplicate assignments
        if (patrolOfficerRepository.existsByPatrolIdAndOfficerId(patrolId, req.officerId())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Officer already assigned to this patrol");
        }

        PatrolOfficer assignment = PatrolOfficer.builder()
                .patrol(patrol)
                .officer(officer)
                .leader(req.leader())
                .build();
        PatrolOfficer saved = patrolOfficerRepository.save(assignment);

        notificationService.notify(new NotificationEvent(
                "Assigned to patrol: " + patrol.getName(),
                "You have been assigned to patrol '" + patrol.getName() + "' scheduled "
                        + patrol.getScheduledStart() + " — " + patrol.getScheduledEnd(),
                List.of(officer),
                NotificationEvent.EventCategory.OFFICER_ASSIGNED
        ));

        return saved;
    }

    // Field officer accepts their assignment. Anyone can accept their own row.
    @Transactional
    public PatrolOfficer acceptAssignment(UUID patrolId, Jwt jwt) {
        User user = userRepository.findByClerkUserId(jwt.getSubject())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED, "User not found"));
        PatrolOfficer assignment = patrolOfficerRepository
                .findByPatrolIdAndOfficerId(patrolId, user.getId())
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.FORBIDDEN, "You are not assigned to this patrol"));
        if (assignment.isAccepted()) return assignment;
        assignment.setAccepted(true);
        assignment.setAcceptedAt(Instant.now());
        PatrolOfficer saved = patrolOfficerRepository.save(assignment);
        auditService.record(jwt, AuditAction.PATROL_OFFICER_ACCEPTED, "PATROL", patrolId,
                user.getFullName() + " accepted the assignment");
        return saved;
    }

    @Transactional
    public void removeOfficer(UUID patrolId, UUID officerId) {
        PatrolOfficer assignment = patrolOfficerRepository.findByPatrolIdAndOfficerId(patrolId, officerId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Assignment not found"));
        patrolOfficerRepository.delete(assignment);
    }

    public List<PatrolOfficer> listOfficers(UUID patrolId) {
        getById(patrolId); // validates patrol exists
        return patrolOfficerRepository.findByPatrolId(patrolId);
    }

    // ── STATUS TRANSITIONS ────────────────────────────────────────────────────

    @Transactional
    public Patrol start(UUID patrolId, Jwt jwt) {
        Patrol patrol = getById(patrolId);
        if (patrol.getStatus() != PatrolStatus.PLANNED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only PLANNED patrols can be started; current status: " + patrol.getStatus());
        }
        patrol.setStatus(PatrolStatus.ACTIVE);
        patrol.setActualStart(Instant.now());
        log.info("Patrol started id={}", patrolId);
        Patrol saved = patrolRepository.save(patrol);

        auditService.record(jwt, AuditAction.PATROL_STARTED, "PATROL", patrolId, "Patrol started");
        notifyAssigned(patrolId,
                "Patrol started: " + patrol.getName(),
                "Your patrol '" + patrol.getName() + "' is now ACTIVE. Report on ground.",
                NotificationEvent.EventCategory.PATROL_STARTED);
        return saved;
    }

    // Load fully-initialised User entities (not LAZY proxies) so the @Async
    // notification thread can read their fields after this transaction closes.
    private void notifyAssigned(UUID patrolId, String title, String body,
                                NotificationEvent.EventCategory category) {
        List<UUID> officerIds = patrolOfficerRepository.findByPatrolId(patrolId).stream()
                .map(po -> po.getOfficer().getId()).toList();
        List<User> officers = userRepository.findAllById(officerIds);
        notificationService.notify(new NotificationEvent(title, body, officers, category));
    }

    @Transactional
    public Patrol complete(UUID patrolId, String closureNotes, Jwt jwt) {
        Patrol patrol = getById(patrolId);
        if (patrol.getStatus() != PatrolStatus.ACTIVE) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                    "Only ACTIVE patrols can be completed; current status: " + patrol.getStatus());
        }
        User closer = userRepository.findByClerkUserId(jwt.getSubject()).orElse(null);
        patrol.setStatus(PatrolStatus.COMPLETED);
        patrol.setActualEnd(Instant.now());
        patrol.setClosureNotes(closureNotes);
        if (closer != null) patrol.setClosedByUserId(closer.getId());
        log.info("Patrol completed id={}", patrolId);
        Patrol saved = patrolRepository.save(patrol);

        auditService.record(jwt, AuditAction.PATROL_COMPLETED, "PATROL", patrolId,
                "Patrol completed. Notes: " + (closureNotes == null ? "—" : closureNotes));
        notifyAssigned(patrolId,
                "Patrol completed: " + patrol.getName(),
                "Patrol '" + patrol.getName() + "' has been marked COMPLETED.",
                NotificationEvent.EventCategory.PATROL_COMPLETED);
        return saved;
    }

    @Transactional
    public Patrol cancel(UUID patrolId, String closureNotes, Jwt jwt) {
        Patrol patrol = getById(patrolId);
        if (patrol.getStatus() == PatrolStatus.COMPLETED) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Cannot cancel a completed patrol");
        }
        User closer = userRepository.findByClerkUserId(jwt.getSubject()).orElse(null);
        patrol.setStatus(PatrolStatus.CANCELLED);
        patrol.setClosureNotes(closureNotes);
        if (closer != null) patrol.setClosedByUserId(closer.getId());
        log.info("Patrol cancelled id={}", patrolId);
        Patrol saved = patrolRepository.save(patrol);

        auditService.record(jwt, AuditAction.PATROL_CANCELLED, "PATROL", patrolId,
                "Patrol cancelled. Reason: " + (closureNotes == null ? "—" : closureNotes));
        return saved;
    }
}
