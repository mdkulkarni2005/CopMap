# CopMap — Database Schema

> **Figma ER diagram:** https://www.figma.com/board/f6ta3QYxO2wUwdOucB0U7T (CopMap — Database Schema)

---

## 1. Design principles

1. **One schema for all 3 operations.** Patrol and Bandobast/Nakabandi are *separate tables* — their shapes differ — but they share `assignments`, `alerts`, `audit_log`, `location_pings` so we don't duplicate infrastructure.
2. **UUIDs everywhere as primary keys.** Sequence-based ids leak insertion order and make multi-region future a pain.
3. **`geography` (PostGIS) columns**, not raw `lat/lng`. We need *"officers within 2 km"* and *"closest naka point"* — PostGIS indexes (GIST) make these fast.
4. **Timestamps with timezone.** All `timestamp` columns are `timestamptz`. No ambiguity, especially across daylight savings.
5. **Append-only audit log.** Never updated; only inserted. Required for chain-of-evidence in police context.
6. **No deletes on operational data.** Status fields handle soft delete (`status = 'CANCELLED'`); rows stay for audit.

---

## 2. Tables in plain English

### `stations`
A police station. Geographic anchor for both who works there (`users`) and what they own (`patrols`, `bandobast`).

### `users`
A person who logs in. **No password column** — Clerk owns the credential. We store `clerk_user_id` (the `sub` from JWT) as the bridge.
- `rank` is the Indian police rank (constable / SI / inspector / ACP / ...).
- `role` is the **app role** (`FIELD_OFFICER` / `STATION_OFFICER` / `SUPERVISOR`) — drives RBAC.

### `patrols`
A single patrol op. Has a `route_geom` (linestring on the map) and ordered `checkpoints`.

### `bandobast`
A bandobast or nakabandi op (`op_type` differentiates). Has a `zone_geom` (polygon) and a set of `deployment_points`.

### `checkpoints` (children of `patrols`)
Ordered waypoints the patrol must visit. `dwell_seconds` is the minimum stop time expected — used to flag suspicious skips.

### `deployment_points` (children of `bandobast`)
Discrete points where officers stand (e.g., 4 corners of a road junction). `role_at_point` describes the role at that point ("naka in-charge", "spike strip operator", "traffic diversion").

### `assignments`
The **bridge table** linking a `user` to a `patrol` OR a `bandobast`. Exactly one of `patrol_id` or `bandobast_id` is non-null. Optional `point_id` says which deployment point inside a bandobast.

### `checkins`
Time-stamped, geotagged proof that an officer was at a particular checkpoint/deployment point. Source of truth for "did the patrol actually happen."

### `location_pings`
Durable, sampled GPS pings (typically 1 per minute or per significant movement). Live high-frequency pings go to Redis; only the sample lands here. **This is the only high-volume write table** — partitioned by month in a real production setup.

### `alerts`
Anything raised by an officer or the system: "suspect spotted," "officer down," "crowd flaring," "vehicle X passed naka."
- `severity` = `INFO` / `WARN` / `CRITICAL`
- Triggers entries in `notifications`.

### `notifications`
One row per (alert × recipient × channel). E.g., one alert may fan out to 3 supervisors × (Email + FCM + Log) = 9 notification rows. Lets us debug "who got told and via what".

### `audit_log`
Append-only. Every state transition on a patrol/bandobast/assignment is captured here with **before** and **after** JSON snapshots. The basis for the after-action PDF report.

---

## 3. Key relationships

```
stations ─┬─< users
          ├─< patrols ─< checkpoints
          └─< bandobast ─< deployment_points

users ─< assignments >─ patrols
users ─< assignments >─ bandobast
                       (one of the two is non-null)

assignments ─< checkins

patrols / bandobast ─< alerts ─< notifications

users ─< location_pings
```

Notation: `─<` means "1 to many".

---

## 4. Why a single `assignments` table for both op types?

**Alternative considered:** `patrol_assignments` + `bandobast_assignments`.

**Why we rejected it:**
- Officer "current assignment" lookup becomes a `UNION` query.
- Notification rules, accept/reject flows are 100% identical.
- The cost is one **CHECK constraint** (`patrol_id IS NOT NULL XOR bandobast_id IS NOT NULL`) — cheap.

**Interview line:** *"I treated `assignments` polymorphically with a CHECK constraint instead of two parallel tables. Saves duplicate logic for accept-reject, status, and notifications."*

---

## 5. Indexes that matter (production prep)

| Table | Index | Why |
|---|---|---|
| `users` | unique on `clerk_user_id` | JWT → user lookup on every request |
| `assignments` | composite on `(user_id, status)` | "show me my active assignments" |
| `location_pings` | GIST on `location`, btree on `(user_id, ts DESC)` | Recent pings + spatial queries |
| `alerts` | btree on `(raised_at DESC)` partial where `resolved_at IS NULL` | Live alert feed |
| `audit_log` | btree on `(entity_type, entity_id, ts)` | Reconstruct history |
| `patrols`, `bandobast` | btree on `(station_id, status)` | Planner dashboard |

In dev (`ddl-auto: update`), JPA creates only basic indexes. We'll add the production ones via a Flyway migration in the final pass.

---

## 6. Data growth estimates (for the video)

| Table | Rows/day (small dept, 200 officers) | After 1 year |
|---|---|---|
| `stations` | 0 | ~50 |
| `users` | 0–1 | ~200 |
| `patrols` | ~40 | ~15,000 |
| `bandobast` | ~2 | ~700 |
| `assignments` | ~100 | ~36,000 |
| `checkins` | ~400 | ~150,000 |
| `location_pings` | ~200,000 | ~70M ← partition this |
| `alerts` | ~10 | ~3,500 |
| `notifications` | ~30 | ~11,000 |
| `audit_log` | ~500 | ~180,000 |

**Conclusion:** only `location_pings` needs partitioning thought (by month). Everything else is Postgres-comfortable for years.

---

## 7. Future migrations we're not doing now (for honesty in the video)

- `users` → multi-station support (`user_station_assignments` table).
- `patrols`/`bandobast` → shared `operations` parent table with discriminator (if more op types arrive).
- `audit_log` → archived to cold storage after N months.
- `location_pings` → table partitioning by month + `DROP PARTITION` after 90 days.
