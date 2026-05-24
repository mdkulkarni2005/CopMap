# CopMap — Police Operations Backend

A backend system (with a thin Next.js frontend for demo / verification) that models two real-world police workflows:

1. **Patrolling** — routine beat / area patrols by a small team of officers.
2. **Bandobast / Nakabandi** — large, planned operations with multiple checkpoints (e.g. festival deployment, VIP movement, vehicle-check drives).

This repository was built as a screening assignment. The goal is not feature count — it is to demonstrate **product understanding, architectural clarity, clean APIs, and a working end-to-end flow** for the two operations above.

---

## Table of Contents

1. [Problem Understanding](#1-problem-understanding)
2. [What is Implemented vs Skipped](#2-what-is-implemented-vs-skipped)
3. [Architecture](#3-architecture)
4. [Tech Stack](#4-tech-stack)
5. [Repository Layout](#5-repository-layout)
6. [Quick Start — Run the Whole Stack with Docker](#6-quick-start--run-the-whole-stack-with-docker)
7. [Manual / Local Development Setup](#7-manual--local-development-setup)
8. [Environment Variables Reference](#8-environment-variables-reference)
9. [Authentication (Clerk JWT)](#9-authentication-clerk-jwt)
10. [API Overview](#10-api-overview)
11. [Real-time (WebSocket / STOMP)](#11-real-time-websocket--stomp)
12. [Database Schema](#12-database-schema)
13. [Diagrams](#13-diagrams)
14. [Trade-offs](#14-trade-offs)
15. [Testing / Smoke Verification](#15-testing--smoke-verification)
16. [Troubleshooting](#16-troubleshooting)
17. [Project Documents](#17-project-documents)

---

## 1. Problem Understanding

A short, factual summary (full notes in [`docs/research.md`](docs/research.md)):

- **Patrolling** — Continuous presence in an assigned beat by 1–4 officers. The **Station House Officer (SHO)** plans the duty roster; constables / head-constables execute on the ground; the duty officer monitors via wireless and now mobile apps. The output is *deterrence + visibility + incident response*.
- **Bandobast** — A planned, large deployment for a known event (rally, festival, election, VVIP visit). The **DCP / SP** approves; the SHO / Inspector plans the layout (sectors, checkpoints, reserves); a Bandobast Officer / Ground Commander coordinates on-site. Officers are drawn from multiple stations and reserves.
- **Nakabandi** — A subset of bandobast: vehicle / person checking at choke-points, usually after intel input. Time-boxed (a few hours to a couple of days).

**Common pattern:** *plan → assign → execute → monitor → close → audit*. CopMap models exactly this lifecycle.

### Actors & Roles

| Role | Who | What they can do |
| --- | --- | --- |
| `FIELD_OFFICER` | Constable / Head Constable | Sees own assignments, accepts duty, streams live location, marks checkpoint reached |
| `STATION_OFFICER` | SHO / Inspector | Creates patrols & bandobast, assigns officers, monitors live map, generates PDFs, closes ops |
| `SUPERVISOR` | DCP / SP | Read-only across stations, audit trail, dashboards |
| `ADMIN` | System admin | Role assignment, user management |

RBAC is enforced at the controller layer via Spring Security + a custom claim on the Clerk JWT. Full RBAC matrix is in [`docs/actors-and-rbac.md`](docs/actors-and-rbac.md).

---

## 2. What is Implemented vs Skipped

### Implemented (end-to-end)

- ✅ User auto-provisioning on first Clerk-authenticated request (role taken from JWT claim, falls back to `FIELD_OFFICER`)
- ✅ Patrol lifecycle: `PLANNED → ACTIVE → COMPLETED / CANCELLED`
- ✅ Bandobast / Nakabandi operations with **multiple checkpoints** and per-checkpoint officer assignment
- ✅ Assignment + acceptance workflow (officer must accept before being marked deployed)
- ✅ Live location ingestion (`POST /api/locations`) → Redis (hot store, last-known + short trail) → STOMP broadcast to `/topic/patrol/{id}` and `/topic/operation/{id}`
- ✅ Alerts / events: SOS, checkpoint reached, off-route — published to STOMP topics + persisted
- ✅ PDF generation (OpenPDF) — **Plan PDF** and **Report PDF** for both patrols and operations
- ✅ Audit trail of every state change (who / when / what), queryable by entity or by actor
- ✅ Notification channels with pluggable providers: **Log** (always on), **Email** (SMTP, flag-gated), **FCM** (stubbed, flag-gated)
- ✅ Dockerized: one `docker compose up` boots Postgres+PostGIS, Redis, and the Spring Boot backend
- ✅ Demo Next.js frontend wired to Clerk + STOMP (sign in → live map → assignment view)

### Intentionally skipped (and why)

- ❌ Production-grade migrations (Flyway/Liquibase) — using `ddl-auto: update` for assignment scope; documented in [`docs/architecture.md`](docs/architecture.md)
- ❌ Mobile app — Next.js page acts as the field-officer client for demo purposes
- ❌ Mock WhatsApp channel — covered conceptually by the pluggable notifier interface; only Log + Email + FCM stub are wired
- ❌ Full unit-test suite — a few smoke tests only; the focus was clean architecture and a working flow
- ❌ Microservice split — single Spring Boot module with clear package boundaries (`auth`, `patrol`, `operation`, `location`, `ws`, `pdf`, `notify`, `audit`) that map 1-to-1 to extraction candidates if scaled out. The boundary diagram in [`docs/architecture.md`](docs/architecture.md) shows the future split.

---

## 3. Architecture

```
                  ┌──────────────────────────────┐
                  │   Next.js Frontend (demo)    │
                  │  Clerk SDK · STOMP/SockJS    │
                  └──────────────┬───────────────┘
                                 │  HTTPS + Bearer (Clerk JWT)
                                 │  WS  + Bearer (Clerk JWT)
                                 ▼
   ┌──────────────────────────────────────────────────────────────┐
   │                  Spring Boot Backend (8080)                  │
   │                                                              │
   │  Security → Clerk JWT (issuer-uri, JWKS auto-fetch)          │
   │                                                              │
   │  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐         │
   │  │  Users   │ │  Patrol  │ │Operation │ │ Location │         │
   │  │  Auth    │ │  Module  │ │  Module  │ │  Module  │         │
   │  └──────────┘ └──────────┘ └──────────┘ └────┬─────┘         │
   │                                              │                │
   │  ┌──────────┐ ┌──────────┐ ┌──────────┐  ┌───┴────┐          │
   │  │   PDF    │ │  Notify  │ │  Audit   │  │  WS    │          │
   │  │ (OpenPDF)│ │ Log·Mail │ │  Trail   │  │ STOMP  │          │
   │  └──────────┘ └──────────┘ └──────────┘  └────┬───┘          │
   │                                               │              │
   └──────────────┬──────────────────┬─────────────┘              │
                  │                  │                            │
                  ▼                  ▼                            ▼
        ┌──────────────────┐ ┌──────────────────┐    /topic/patrol/{id}
        │  PostgreSQL 16   │ │     Redis 7      │    /topic/operation/{id}
        │  + PostGIS       │ │  last-known loc  │    /topic/alerts
        │  (durable state) │ │  short trails    │
        └──────────────────┘ └──────────────────┘
```

### Why Redis?

- **Hot location store** — Field officers stream GPS every 5–10s. Writing each ping to Postgres would saturate the DB. Locations land in Redis (`loc:officer:{id}` + a capped list `trail:officer:{id}`) and are **periodically snapshotted** to Postgres for the audit / report PDF.
- **Pub/sub plumbing** — STOMP broadcasts are local to one node today, but Redis pub/sub is the planned backbone when the backend is scaled horizontally.

### Why STOMP-over-WebSocket?

Plain WS works, but STOMP gives us topics (`/topic/patrol/{id}`) and per-user queues for free, which is exactly the routing pattern a control room needs. Frontend uses `@stomp/stompjs` over SockJS for browser fallbacks.

Detailed write-up: [`docs/architecture.md`](docs/architecture.md).

---

## 4. Tech Stack

| Layer | Choice | Notes |
| --- | --- | --- |
| Backend | **Spring Boot 3.5** on **Java 21** | Web, Security, Data JPA, Data Redis, WebSocket, OAuth2 Resource Server, Mail |
| DB | **PostgreSQL 16 + PostGIS** | Geo types for routes / checkpoints |
| Cache / Realtime | **Redis 7** | Hot location store + future broker |
| Auth | **Clerk (hosted)** | JWT verification via `issuer-uri`, role claim mapped to Spring authorities |
| PDF | **OpenPDF 2.0** | Plan + Report templates |
| Frontend | **Next.js 16 + React 19**, Tailwind v4 | `@clerk/nextjs`, `@stomp/stompjs`, `sockjs-client` |
| Build | **Maven** (backend), **npm** (frontend) | `mvnw` wrapper committed |
| Container | **Docker** + **docker compose** | One-command full stack |

---

## 5. Repository Layout

```
.
├── backend/                        Spring Boot service
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/java/in/copmap/backend
│       ├── auth/                   Clerk JWT → SecurityContext, role resolver
│       ├── users/                  Auto-provisioning, /api/me, /api/users
│       ├── patrol/                 Patrols + assignments + lifecycle
│       ├── operation/              Bandobast + checkpoints + checkpoint officers
│       ├── location/               Live location ingestion + Redis store
│       ├── ws/                     STOMP config + topic broadcasters
│       ├── pdf/                    OpenPDF plan / report generators
│       ├── notify/                 Log / Email / FCM notifiers
│       └── audit/                  Append-only audit trail
├── frontend/                       Next.js demo client
├── docs/                           Architecture, schema, RBAC, research, diagrams
├── img/                            Screenshots used in this README / docs
├── docker-compose.yml              Full stack — db, redis, backend
├── test-jwt.html                   Standalone page: get a Clerk JWT to test APIs
├── test-ws.html                    Standalone page: STOMP subscribe smoke test
└── task.md                         Original screening task brief
```

---

## 6. Quick Start — Run the Whole Stack with Docker

> **Prerequisites:** Docker Desktop (or Docker Engine + Compose v2), and ports `5432`, `6379`, `8080` free on your machine. Frontend separately needs Node 20+ if you want the UI.

```bash
# 1. Clone
git clone <this-repo-url> copmap
cd copmap

# 2. Bring the backend stack up (Postgres + Redis + Spring Boot)
docker compose up -d --build

# 3. Tail backend logs to confirm boot
docker compose logs -f backend
#   …
#   Started CopmapBackendApplication in 7.4 s
#   Tomcat started on port 8080 …

# 4. Health check
curl http://localhost:8080/actuator/health
# {"status":"UP"}
```

The Clerk issuer and role-claim defaults in `docker-compose.yml` point at the same Clerk test instance used during development, so authenticated requests work out of the box with the keys included in `frontend/.env.local`. **For your own deployment swap these to your own Clerk instance** (see [Section 8](#8-environment-variables-reference)).

### Run the frontend

```bash
cd frontend
cp .env.local.example .env.local   # if you've created a fresh Clerk app; otherwise the existing .env.local works
npm install
npm run dev
# open http://localhost:3000
```

### Tear down

```bash
docker compose down              # stop containers, keep data
docker compose down -v           # stop and WIPE Postgres + Redis volumes
```

---

## 7. Manual / Local Development Setup

If you don't want everything in Docker (faster JVM hot-reload, easier debugger attach):

### Backend

```bash
# 1. Boot only DB + Redis from compose
docker compose up -d db redis

# 2. Run the Spring Boot app on the host
cd backend
./mvnw spring-boot:run
#   (uses application.yml defaults: localhost:5432 / localhost:6379)
```

### Frontend

```bash
cd frontend
npm install
npm run dev   # http://localhost:3000
```

### Build a production JAR

```bash
cd backend
./mvnw clean package -DskipTests
java -jar target/backend-0.0.1-SNAPSHOT.jar
```

---

## 8. Environment Variables Reference

### Backend (`docker-compose.yml` / `application.yml`)

| Variable | Default | Purpose |
| --- | --- | --- |
| `DB_URL` | `jdbc:postgresql://localhost:5432/copmap` | JDBC URL |
| `DB_USER` / `DB_PASSWORD` | `copmap` / `copmap_dev_pwd` | DB creds |
| `REDIS_HOST` / `REDIS_PORT` | `localhost` / `6379` | Redis |
| `CLERK_ISSUER` | `https://fluent-shark-11.clerk.accounts.dev` | Clerk issuer URL (JWKS auto-derived) |
| `CLERK_ROLE_CLAIM` | `role` | JWT claim that holds the user's role |
| `SERVER_PORT` | `8080` | Backend HTTP port |
| `NOTIFY_EMAIL_ENABLED` | `false` | Toggle SMTP notifications |
| `MAIL_HOST` / `MAIL_PORT` / `MAIL_USERNAME` / `MAIL_PASSWORD` | Gmail SMTP defaults | Only used when email is enabled |
| `NOTIFY_FCM_ENABLED` | `false` | Toggle FCM notifier |

### Frontend (`frontend/.env.local`)

| Variable | Purpose |
| --- | --- |
| `NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY` | Clerk frontend key |
| `CLERK_SECRET_KEY` | Clerk server SDK key |
| `NEXT_PUBLIC_CLERK_SIGN_IN_URL` / `_SIGN_UP_URL` | Clerk redirect paths |
| `NEXT_PUBLIC_API_URL` | Backend REST base — `http://localhost:8080` for local |
| `NEXT_PUBLIC_WS_URL` | STOMP endpoint — `http://localhost:8080/ws-sockjs` |

> ⚠️ The Clerk keys checked into `frontend/.env.local` belong to a **development** Clerk instance. They are safe to commit for review purposes, but rotate / replace them when forking for your own use.

---

## 9. Authentication (Clerk JWT)

CopMap does **not** manage passwords. Clerk handles sign-up, sign-in, MFA, and email verification, and the backend trusts the JWT.

1. Frontend obtains a Clerk session JWT.
2. Frontend calls backend with `Authorization: Bearer <jwt>`.
3. Spring's OAuth2 Resource Server verifies the signature against Clerk's JWKS (fetched automatically from `${CLERK_ISSUER}/.well-known/jwks.json`).
4. A `JwtAuthenticationConverter` reads the `role` claim and maps it to `ROLE_FIELD_OFFICER`, `ROLE_STATION_OFFICER`, `ROLE_SUPERVISOR`, or `ROLE_ADMIN`.
5. First-time users are auto-provisioned into the `users` table.

### Getting a JWT for manual API testing

The repository ships with **`test-jwt.html`** — open it in a browser, sign in with Clerk, and copy the token printed on the page. Paste it as the `Bearer` token in Postman / curl.

```bash
curl http://localhost:8080/api/me \
  -H "Authorization: Bearer $JWT"
```

---

## 10. API Overview

Base URL: `http://localhost:8080`. All endpoints (except `/actuator/health`) require a Clerk JWT.

| Group | Endpoint | Method | Role |
| --- | --- | --- | --- |
| **Me** | `/api/me` | `GET` | any |
| | `/api/me/role` | `PATCH` | ADMIN |
| **Users** | `/api/users` | `GET` | STATION_OFFICER+ |
| **Stations** | `/api/stations` | `GET` `POST` | STATION_OFFICER+ |
| **Patrols** | `/api/patrols` | `POST` `GET` | STATION_OFFICER creates |
| | `/api/patrols/{id}` | `GET` | assigned officer + planner |
| | `/api/patrols/{id}/officers` | `POST` `GET` | STATION_OFFICER |
| | `/api/patrols/{id}/officers/accept` | `POST` | FIELD_OFFICER (self) |
| | `/api/patrols/{id}/officers/{oid}` | `DELETE` | STATION_OFFICER |
| | `/api/patrols/{id}/start` `/complete` `/cancel` | `POST` | STATION_OFFICER |
| | `/api/patrols/{id}/plan.pdf` `/report.pdf` | `GET` | STATION_OFFICER+ |
| **Operations** (Bandobast) | `/api/operations` | `POST` `GET` | STATION_OFFICER creates |
| | `/api/operations/{id}` | `GET` | assigned + planner |
| | `/api/operations/{id}/checkpoints` | `POST` `GET` | STATION_OFFICER |
| | `/api/operations/checkpoints/{cid}` | `DELETE` | STATION_OFFICER |
| | `/api/operations/checkpoints/{cid}/officers` | `POST` `GET` | STATION_OFFICER |
| | `/api/operations/{id}/officers` | `POST` `GET` | STATION_OFFICER |
| | `/api/operations/{id}/officers/accept` | `POST` | FIELD_OFFICER (self) |
| | `/api/operations/{id}/officers/{oid}` | `DELETE` | STATION_OFFICER |
| | `/api/operations/{id}/start` `/complete` `/cancel` | `POST` | STATION_OFFICER |
| | `/api/operations/{id}/plan.pdf` `/report.pdf` | `GET` | STATION_OFFICER+ |
| **Location** | `/api/locations` | `POST` | FIELD_OFFICER (own pings) |
| | `/api/locations/officer/{id}` | `GET` | STATION_OFFICER+ |
| | `/api/locations/patrol/{id}` | `GET` | STATION_OFFICER+ |
| | `/api/locations/operation/{id}` | `GET` | STATION_OFFICER+ |
| **Audit** | `/api/audit/entity/{type}/{id}` | `GET` | STATION_OFFICER+ |
| | `/api/audit/actor/{userId}` | `GET` | SUPERVISOR+ |

A Postman collection capturing every request with sample bodies lives in [`docs/`](docs/) (see *Project Documents* below); import it into Postman and set `{{baseUrl}}` and `{{jwt}}` variables.

---

## 11. Real-time (WebSocket / STOMP)

- **Endpoint**: `ws://localhost:8080/ws-sockjs` (SockJS) or raw `ws://localhost:8080/ws`
- **Auth**: send the Clerk JWT in the `Authorization` STOMP header on `CONNECT`
- **Topics**:
  - `/topic/patrol/{patrolId}` — live officer pings + status changes
  - `/topic/operation/{operationId}` — same, for bandobast
  - `/topic/operation/{operationId}/checkpoint/{cpId}` — checkpoint-scoped events
  - `/topic/alerts` — SOS / off-route alerts (subscribed by control room)
- **Smoke test page**: open `test-ws.html`, paste a JWT, hit *Connect* — you'll see live frames as soon as a `POST /api/locations` is made.

---

## 12. Database Schema

Core tables (full schema in [`docs/schema.md`](docs/schema.md)):

```
users (id, clerk_id, name, email, role, station_id, created_at)
stations (id, name, code, jurisdiction)

patrols (id, title, beat, scheduled_start, scheduled_end, status, station_id, planner_id, …)
patrol_officers (patrol_id, user_id, accepted_at, removed_at)

operations (id, title, type[BANDOBAST|NAKABANDI], scheduled_start, scheduled_end, status, station_id, planner_id, …)
operation_checkpoints (id, operation_id, name, lat, lng, sequence)
operation_officers (operation_id, user_id, accepted_at, removed_at)
checkpoint_officers (checkpoint_id, user_id, accepted_at)

location_pings (id, user_id, patrol_id?, operation_id?, lat, lng, recorded_at)
   -- hot path lives in Redis; durable snapshots land here

alerts (id, type[SOS|OFF_ROUTE|CHECKPOINT_REACHED], user_id, patrol_id?, operation_id?, payload_json, created_at)

audit_log (id, actor_id, entity_type, entity_id, action, before_json, after_json, at)
```

Status enums:

- `PatrolStatus`     : `PLANNED → ACTIVE → COMPLETED | CANCELLED`
- `OperationStatus`  : `PLANNED → ACTIVE → COMPLETED | CANCELLED`
- `OperationType`    : `BANDOBAST | NAKABANDI`

---

## 13. Diagrams

See [`docs/diagrams.md`](docs/diagrams.md) for:

- **C4 container diagram** of the system
- **ER diagram** for the schema above
- **Sequence diagrams** for:
  1. *Patrol creation → assignment → acceptance → start → live tracking → completion*
  2. *Bandobast with checkpoints → officer routing → SOS alert → control-room dashboard*
- **State machines** for `PatrolStatus` and `OperationStatus`

Screenshots of the demo UI live in [`img/`](img/).

---

## 14. Trade-offs

- **Monolith first, modular packages.** A single deployable is faster to reason about for an assignment. Each package has one Spring `@Service` aggregate root and zero cross-package field references, so an extraction (e.g. spinning out `location` as its own service backed only by Redis + a write-behind worker) is a refactor, not a rewrite.
- **`ddl-auto: update` instead of Flyway.** Cheaper to demo. Production should switch to Flyway and a `validate` strategy — flagged in [`docs/architecture.md`](docs/architecture.md).
- **Clerk instead of homegrown auth.** Saves weeks of work on MFA, session, email verification — and the project ships with a real working sign-in flow rather than a fake one.
- **OpenPDF over iText.** AGPL-clean, sufficient for our simple plan / report layouts.
- **STOMP-over-WS over plain WS or SSE.** Need topic routing for many concurrent operations; STOMP gives that natively and we can swap the in-memory broker for RabbitMQ / ActiveMQ without changing the API.
- **Redis broker not yet wired.** Single-node STOMP is enough for the demo; the architecture note documents what changes when we add a second backend instance.
- **No mobile app.** The Next.js page demonstrates the same API a mobile app would consume, which is what's actually being evaluated.

---

## 15. Testing / Smoke Verification

```bash
# Backend unit / slice tests
cd backend && ./mvnw test

# Manual end-to-end smoke (5 minutes):
# 1.  docker compose up -d
# 2.  Open test-jwt.html, sign in, copy JWT
# 3.  curl POST /api/patrols   (as STATION_OFFICER)         → returns patrolId
# 4.  curl POST /api/patrols/{id}/officers                  → assign yourself
# 5.  curl POST /api/patrols/{id}/officers/accept           → as FIELD_OFFICER
# 6.  curl POST /api/patrols/{id}/start
# 7.  Open test-ws.html, subscribe to /topic/patrol/{id}
# 8.  curl POST /api/locations  (lat/lng) — watch frames appear in test-ws.html
# 9.  curl POST /api/patrols/{id}/complete
# 10. curl GET  /api/patrols/{id}/report.pdf -o report.pdf
```

---

## 16. Troubleshooting

| Symptom | Likely cause | Fix |
| --- | --- | --- |
| `connection refused` from backend on first `up` | Backend booted before Postgres was actually ready | `docker compose restart backend` (the healthcheck usually catches this on subsequent boots) |
| `401 Unauthorized` on every request | JWT expired, or `CLERK_ISSUER` mismatch between frontend and backend | Refresh the JWT from `test-jwt.html`; ensure both ends point at the same Clerk instance |
| `403 Forbidden` even with a valid JWT | Your Clerk JWT template doesn't include the `role` claim; defaults to `FIELD_OFFICER` | In Clerk Dashboard → JWT Templates, add `"role": "STATION_OFFICER"` or use the `PATCH /api/me/role` endpoint with an admin token |
| `Cannot connect to STOMP` | Browser blocking ws:// from https://, or SockJS fallback off | Use `http://localhost:3000` (not https) in dev; check `NEXT_PUBLIC_WS_URL` |
| PostGIS extension missing | Wrong Postgres image | docker-compose uses `postgis/postgis:16-3.4` — do not swap to vanilla `postgres:16` |
| Email notifier silently no-ops | `NOTIFY_EMAIL_ENABLED=false` (default) | Set the env var to `true` and provide `MAIL_USERNAME` + Gmail app password |

---

## 17. Project Documents

| File | What's in it |
| --- | --- |
| [`task.md`](task.md) | Original screening brief (kept verbatim) |
| [`docs/research.md`](docs/research.md) | Notes on real-world patrol / bandobast / nakabandi |
| [`docs/actors-and-rbac.md`](docs/actors-and-rbac.md) | Role matrix + per-endpoint access table |
| [`docs/architecture.md`](docs/architecture.md) | Long-form architecture write-up, service boundaries, scaling plan |
| [`docs/schema.md`](docs/schema.md) | Database schema, indexes, design notes |
| [`docs/diagrams.md`](docs/diagrams.md) | C4 / ER / sequence diagrams |
| [`frontend/USER-GUIDE.md`](frontend/USER-GUIDE.md) | How to drive the demo frontend |

---

## Author

Built as a screening submission for the CopMap Backend Engineer role.

For questions about running this repo, please refer to the [Troubleshooting](#16-troubleshooting) section first — most issues are environment-variable mismatches between the frontend and the backend.
