# CopMap — System Architecture

> **Figma diagram:** https://www.figma.com/board/4oGN2Tr5PbknB94oRc8asb (CopMap — System Architecture)

---

## 1. Style: modular monolith, microservice-ready

CopMap is implemented as a **single Spring Boot deployable** with strict **module boundaries** inside. Each module (`users`, `patrol`, `bandobast`, `assignment`, `tracking`, `notification`, `pdf`, `audit`) is a self-contained package with its own controllers, services, and repositories.

**Why monolith, not microservices?**
- Single developer + screening scope. Three separate services would be theatre, not engineering.
- Network calls between modules become method calls — faster local dev.
- Module boundaries are enforced via package structure + DTOs (no cross-module entity leakage), so each module **can be extracted into its own service later** without rewriting domain logic.

**The interview line:** *"It's a modular monolith with cohesive packages. If load on the location-tracking path grew, I'd extract just that module — the boundaries are already there."*

---

## 2. Top-down request flow

```
Client (Officer / Planner / Supervisor)
   │
   │  1. Login via Clerk → Clerk returns JWT
   ▼
Frontend (Next.js on Vercel)
   │
   │  2. HTTPS request, JWT in Authorization header
   ▼
Spring Boot Backend
   │
   │  3. SecurityFilter validates JWT against Clerk JWKS (public keys)
   │     - if valid: builds Authentication object with roles
   │     - if invalid: 401
   ▼
   @RestController (URL routing, validation)
   │
   │  4. DTOs in → calls service
   ▼
   @Service (business rules)
   │
   │  5. uses @Repository for DB or RedisTemplate for cache
   ▼
   Postgres / Redis
```

Parallel flow: live updates go through a **WebSocket (STOMP)** channel, not REST. See §5.

---

## 3. Modules (service boundaries)

| Module | Responsibility | Key tables |
|---|---|---|
| `users` | Profiles, ranks, station mapping, RBAC | `users`, `stations` |
| `auth` | Clerk JWT verification, role extraction (no user storage — Clerk owns identity) | — |
| `patrol` | Patrol planning, checkpoint design, lifecycle | `patrols`, `checkpoints` |
| `bandobast` | Bandobast & Nakabandi planning, deployment points | `bandobast`, `deployment_points` |
| `assignment` | Bridge: officer ↔ operation. Accept / reject / status | `assignments`, `checkins` |
| `tracking` | Location ingest (high write rate). Geo queries. | `location_pings` (+ Redis) |
| `alerts` | Officer or system-raised alerts | `alerts` |
| `notification` | Email + FCM + Logs fan-out | `notifications` |
| `pdf` | Generate plan and after-action report PDFs | reads from above |
| `audit` | Append-only log of every state change | `audit_log` |
| `ws` | WebSocket gateway for live monitoring | — |

---

## 4. Where Redis is used — and why specifically

Redis is **not** just a cache here. It plays three distinct roles:

### 4.1 Live officer location (hot path)
Officers ping their GPS every 5–15 s. Writing every ping to Postgres would mean millions of rows/day per few hundred officers.
- **Strategy:** every ping → Redis `GEOADD copmap:live:officers <lng> <lat> <user_id>`.
- A background job **flushes durable snapshots to Postgres** (e.g., every 60 s, or on big position deltas) into `location_pings`.
- The **live monitoring map** reads from Redis (`GEOSEARCH`), not Postgres — sub-millisecond.

### 4.2 Pub/Sub for WebSocket fan-out
When an alert is raised on Node A and a planner is connected via WebSocket on Node B, we need both nodes to push the update.
- **Strategy:** any event the UI cares about → published to a Redis channel (`copmap:events:alerts`, `copmap:events:tracking`).
- Each Spring Boot node subscribes; on receive, pushes to its own WebSocket clients.
- This makes the backend **horizontally scalable** — add more pods without losing real-time consistency.

### 4.3 Idempotency keys + short-term cache
- Clerk JWT verification cache (`copmap:jwks:<kid>` with TTL = JWKS rotation interval) — saves a network hop per request.
- Idempotency on "officer accepts assignment" type endpoints — avoid double-accept on retry.

**Interview line:** *"Redis carries the hot path: live geo, pub/sub for cross-node WebSocket, and tiny TTL caches. Postgres remains the source of truth for everything durable."*

---

## 5. Real-time mechanism: WebSocket (STOMP), not polling

| Need | Choice | Reason |
|---|---|---|
| Officer → server location pings | **HTTPS POST** (small batched payload) | Officer outbound, no need for back-channel. Simpler. |
| Server → planner live map updates | **WebSocket / STOMP** | Many recipients, low latency, server-pushed. |
| Server → officer alerts ("new assignment", "reserve called in") | **WebSocket** (foreground) + **FCM push** (background) | App may be backgrounded; FCM wakes it. |
| Cross-node distribution | **Redis Pub/Sub** | Stateless backend pods. |

**Why not polling?** Polling every 5 s × N clients = N×0.2 req/s wasted. WebSocket is one persistent connection per client; updates only flow when something changes.

**Why STOMP, not raw WebSocket?** STOMP gives free topic-based routing (`/topic/operation.{id}`, `/topic/station.{id}`) — Spring's built-in support saves us from designing a custom envelope format.

---

## 6. Auth — Clerk JWT verification (no sessions)

CopMap is **stateless** w.r.t. auth: Spring Boot does not store sessions.

1. User logs in via Clerk on the frontend (Next.js).
2. Clerk issues a short-lived JWT (signed with Clerk's private key).
3. Frontend sends JWT on every request.
4. Spring Security filter:
   - Fetches Clerk's **JWKS** (public keys) from `https://<clerk-issuer>/.well-known/jwks.json`, caches in Redis.
   - Verifies JWT signature + `iss` + `aud` + `exp`.
   - Extracts `sub` (Clerk user id) and our `role` claim (set via Clerk metadata).
   - Builds Spring `Authentication` with roles → `@PreAuthorize` works downstream.

**Why this is good:** zero password handling on our side, zero session storage, easy horizontal scale.

---

## 7. Notifications — strategy pattern

```
AlertRaisedEvent ──> NotificationOrchestrator
                         ├─ EmailChannel  (JavaMailSender → SMTP)
                         ├─ FcmChannel    (Firebase Admin SDK)
                         └─ LogChannel    (structured log line, always on)
```

Each `Channel` implements the same `NotificationChannel` interface. Adding/removing channels = registering/unregistering a bean. No core code changes.

WhatsApp channel is **deliberately not implemented** (scope decision — task explicitly allows skipping). The interface would accommodate it later.

---

## 8. PDF generation — sync first, async later

For the screening submission we generate PDFs **synchronously** on request:
- `GET /api/patrols/{id}/plan.pdf` → builds and returns PDF on the spot.
- Library: **OpenPDF** (LGPL fork of iText; safe to use for free).

For production at scale (large bandobasts with 100+ pages), this would move to a background job (Spring `@Async` + a `pdf_jobs` table). We keep the controller signature compatible so the upgrade is non-breaking.

---

## 9. Deployment view

```
Vercel (Next.js)  ────HTTPS────►  Railway (Spring Boot in Docker)
                                     │
                                     ├──TCP──► Railway Postgres + PostGIS
                                     └──TCP──► Railway Redis
```

Both Postgres and Redis are also reproducible locally via `docker compose up`. Same images. Same versions.

**For the screening submission**, the README will ship a `docker-compose up` that runs the full stack locally — no cloud needed to grade.

---

## 10. Trade-offs we accepted (call these out in the video)

| Decision | What we gave up | Why it's OK for this scope |
|---|---|---|
| Modular monolith | Polyglot teams + independent scaling | Single developer, screening scope |
| `ddl-auto: update` in dev | Schema migrations under code review | Final submission switches to Flyway-style |
| Redis as both cache & pub/sub | Two specialized stores | Fewer moving parts; Redis is good at both |
| Sync PDF | Throughput on huge ops | Smallest correct version first |
| Clerk for auth | Vendor lock-in | Zero password risk + faster delivery |
| Skip WhatsApp channel | Wider reach | Explicitly allowed in task |
| One frontend deployment | Different per-role apps | Role-based routes inside one Next.js app |
