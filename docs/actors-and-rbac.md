# CopMap — Actors & Role-Based Access Control (RBAC)

## 1. The three application roles

We collapse Indian police hierarchy (which runs Constable → CP, ~9 levels) into **3 application roles**. This is enough to model permissions without overfitting.

| App role | Maps to ranks | Examples in real life |
|---|---|---|
| `FIELD_OFFICER` | Constable, Head Constable, ASI, Sub-Inspector | Officer on a beat, officer at a naka point |
| `STATION_OFFICER` | Inspector / SHO | SHO planning today's roster |
| `SUPERVISOR` | ACP, DCP, Joint CP, CP | District-level oversight |

## 2. Authentication assumptions

- Identity is owned by **Clerk** (Bearer JWT).
- Spring Boot **does not store passwords** and **does not maintain sessions**.
- A user row in `users` is created/synced on first JWT seen (`clerk_user_id` becomes the foreign identity).
- Role is set via Clerk's public metadata; mapped to a Spring `GrantedAuthority` named `ROLE_FIELD_OFFICER` / `ROLE_STATION_OFFICER` / `ROLE_SUPERVISOR`.

## 3. Permission matrix

| Action | FIELD_OFFICER | STATION_OFFICER | SUPERVISOR |
|---|---|---|---|
| View own assignments | ✅ | ✅ | ✅ |
| Accept / reject own assignment | ✅ | ❌ | ❌ |
| Send GPS location | ✅ | ❌ | ❌ |
| Check-in at a checkpoint | ✅ | ❌ | ❌ |
| Raise an alert | ✅ | ✅ | ✅ |
| Create a patrol | ❌ | ✅ (own station) | ✅ |
| Create a bandobast | ❌ | ✅ (own station) | ✅ |
| Assign officers | ❌ | ✅ (own station) | ✅ |
| View live map | ❌ | ✅ (own station) | ✅ (all stations) |
| Generate plan PDF | ❌ | ✅ | ✅ |
| Generate after-action report PDF | ❌ | ✅ | ✅ |
| Close an operation | ❌ | ✅ (creator or station SHO) | ✅ |
| View audit trail | ❌ | ✅ (own station) | ✅ (all stations) |
| Cross-station reports | ❌ | ❌ | ✅ |

## 4. Enforcement strategy in Spring

Two layers:

### 4.1 Spring Security `@PreAuthorize` on controllers
Coarse, role-only checks:
```java
@PreAuthorize("hasRole('STATION_OFFICER') or hasRole('SUPERVISOR')")
@PostMapping("/api/patrols")
public PatrolResponse create(...) { ... }
```

### 4.2 Service-layer ownership checks
Roles alone aren't enough — a STATION_OFFICER can only act on their own station's data. So services run a second check:

```java
public Patrol close(UUID patrolId, AuthenticatedUser actor) {
    Patrol p = patrolRepo.findById(patrolId).orElseThrow();
    if (actor.role() == STATION_OFFICER && !p.getStationId().equals(actor.stationId())) {
        throw new ForbiddenException("Different station");
    }
    // SUPERVISOR has no station check
    ...
}
```

**Interview line:** *"Role check is necessary but not sufficient. I enforce **ownership** at the service layer — a station officer cannot touch another station's patrol even with the right role."*

## 5. Who plans / executes / monitors / closes (mapping to the task questions)

| Stage | Driving role |
|---|---|
| **Plan** an operation | `STATION_OFFICER` (or `SUPERVISOR` for big bandobast) |
| **Assign** officers | `STATION_OFFICER` who created the op, or `SUPERVISOR` |
| **Execute** the operation on the ground | `FIELD_OFFICER` |
| **Monitor** in real-time | `STATION_OFFICER` (own station) + `SUPERVISOR` (all) |
| **Close** + sign off | `STATION_OFFICER` (creator or station SHO) or `SUPERVISOR` |
