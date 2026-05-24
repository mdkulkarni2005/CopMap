# CopMap — User Guide

A page-by-page tour of the app, with every workflow spelled out.
Use this for interview prep — every feature here maps to a backend API.

---

## 🗺️ The 5 pages

### 1. Dashboard (`/dashboard`)
**What it shows:** Snapshot of everything happening across the station.

- **Hero card** — your name, role, quick-action buttons
- **4 stat cards** — counts of active patrols, planned patrols, active operations, total operations
- **Recent Patrols list** — last 5 patrols, click to open detail
- **Recent Operations list** — last 5 operations, click to open detail

**APIs called:** `GET /api/me`, `GET /api/patrols`, `GET /api/operations`

---

### 2. Patrols (`/patrols`)
**What it shows:** Every patrol (routine beat duty) at this station.

- **Status filter** (PLANNED / ACTIVE / COMPLETED / CANCELLED / All)
- **Table** with name, station, status badge, scheduled time
- **+ New Patrol** button (top right) → goes to `/patrols/new`
- **Click any row** → opens the patrol detail page

**APIs called:** `GET /api/patrols?status=...`

---

### 3. Create Patrol (`/patrols/new`)
A form to plan a new patrol.

**Fields:**
- **Patrol name** — human-readable (e.g. "Night Patrol – Sector 4")
- **Station ID** — UUID of the police station (paste from Postgres)
- **Scheduled start / end** — when the patrol should run
- **Notes** — optional free text (route, special instructions)

**APIs called:** `POST /api/patrols`

After creation → redirects to the patrol detail page.

---

### 4. Patrol Detail (`/patrols/[id]`)
The heart of the app. **Everything you can do with a patrol lives here.**

**Top toolbar (shows different buttons based on status):**

| Patrol status | Buttons you see |
|---|---|
| **PLANNED** | ▶ Start Patrol · Cancel · Plan PDF · Report PDF |
| **ACTIVE** | ✓ Complete · Cancel · Plan PDF · Report PDF |
| **COMPLETED** / **CANCELLED** | Plan PDF · Report PDF only (no actions) |

**Three sections on the page:**

#### A. Timeline (left)
- Scheduled vs actual start/end times
- Notes
- Closure notes (filled when you complete/cancel)

#### B. Assigned officers (left)
- List of officers assigned
- Badge: LEADER or MEMBER
- **+ Assign officer** → opens modal (paste officer ID + leader checkbox)
- **Remove** button on each officer (with confirm)
- Helper text: your own officer ID is printed below the list

#### C. Audit trail (right)
- Every action ever taken on this patrol, newest first
- Shows: action type, who did it, when, details
- Pure read-only log

**APIs called:**
- `GET /api/patrols/{id}` (the patrol)
- `GET /api/patrols/{id}/officers` (assigned list)
- `GET /api/audit/entity/PATROL/{id}` (history)
- `POST /api/patrols/{id}/start`
- `POST /api/patrols/{id}/complete` (with closureNotes)
- `POST /api/patrols/{id}/cancel` (with closureNotes)
- `POST /api/patrols/{id}/officers` (assign)
- `DELETE /api/patrols/{id}/officers/{officerId}` (remove)
- `GET /api/patrols/{id}/plan.pdf`
- `GET /api/patrols/{id}/report.pdf`

---

### 5. Operations (`/operations`)
Same shape as Patrols list, but for bigger operations.

**Two filters:** Type (BANDOBAST / NAKABANDI / All) + Status

**+ New Operation** → `/operations/new`

---

### 6. Create Operation (`/operations/new`)
**Extra fields compared to Patrol form:**
- **Type** — BANDOBAST (large planned deployment) or NAKABANDI (roadblock/checkpost)
- **Description** — what the operation is about
- **Area** — geographic area covered

**APIs called:** `POST /api/operations`

---

### 7. Operation Detail (`/operations/[id]`)
Same as Patrol Detail but with one **extra section: Checkpoints.**

**A checkpoint** is a named post within an operation (e.g., "Gate 1", "NH4 Junction").

- **+ Add checkpoint** modal (name + optional location)
- Each checkpoint shows assigned officers
- **+ Officer** button on each checkpoint → assign officer to *that specific checkpoint*
- **Remove** to delete the checkpoint

**Two levels of officer assignment** here:
1. **Operation-level officer** — assigned to the whole operation (with "IN-CHARGE" flag)
2. **Checkpoint-level officer** — assigned to a specific named post

**APIs called (additional vs patrols):**
- `GET /api/operations/{id}/checkpoints`
- `POST /api/operations/{id}/checkpoints`
- `DELETE /api/operations/checkpoints/{id}`
- `GET /api/operations/checkpoints/{id}/officers`
- `POST /api/operations/checkpoints/{id}/officers`

---

### 8. Live Monitor (`/monitor`)
Real-time officer location feed via **WebSocket**.

**Top panel — Subscription controls:**
- Pick type: PATROL or OPERATION
- Paste the patrol/operation ID
- Click **Subscribe** → status badge turns green ("Connected")
- Click **Disconnect** → closes the socket

> The "Disconnected" badge by default is **expected** — you haven't told it what to listen to yet.

**Two side-by-side panels:**
- **Live feed** — every new location push appears at the top instantly (no refresh)
- **Current positions** — snapshot from Redis: last known location of each assigned officer

**Bottom panel — Push your location (testing helper):**
- Lets you act as an officer with a GPS device
- Fields: lat, lng, accuracy
- Click "Push location" → backend stores it in Redis + broadcasts via WebSocket
- If you're subscribed above, you'll see your own push appear in the live feed

**APIs called:**
- `GET /api/locations/patrol/{id}` (initial snapshot)
- `GET /api/locations/operation/{id}`
- `POST /api/locations` (push)
- **WebSocket:** subscribe to `/topic/locations/patrol/{id}` or `/topic/locations/operation/{id}`

---

### 9. My Profile (`/me`)
Your own info from the backend's perspective.

- **Top card:** your record in our database (id, email, role, when you joined)
- **Bottom card:** every action you've ever taken in the system (audit trail filtered to you)

**APIs called:** `GET /api/me`, `GET /api/audit/actor/{userId}`

---

## 🎯 Happy-path workflow (for a demo / interview)

### Setup (one time, in your terminal)
Insert a station so you have an ID to work with:
```bash
docker exec -it copmap-db psql -U copmap -d copmap -c "
INSERT INTO stations (id, name, code, address, created_at)
VALUES (gen_random_uuid(), 'Shivajinagar Police Station', 'SHV-01', 'Shivajinagar, Pune', now())
RETURNING id;
"
```
Copy the UUID it prints.

---

### Patrol — full lifecycle (3 minutes)
1. **Sidebar → Patrols → + New Patrol**
2. Fill the form (paste station UUID) → **Create Patrol** → lands on detail page
3. Status badge: **PLANNED**
4. **+ Assign officer** → paste your own officer ID (shown on the page) → tick "Leader" → **Assign**
5. **▶ Start Patrol** → status badge changes to **ACTIVE**, "Actual start" gets a timestamp
6. **✓ Complete** → opens modal → write closure notes → **Mark Complete** → status: **COMPLETED**
7. Watch the **Audit trail** on the right grow with each action
8. **Plan PDF / Report PDF** → downloads the document

---

### Operation — full lifecycle with checkpoints (4 minutes)
1. **Sidebar → Operations → + New Operation**
2. Pick **BANDOBAST**, fill in name + station UUID → **Create Operation** → detail page
3. **+ Add checkpoint** → "Gate 1" → Add
4. **+ Add checkpoint** → "Gate 2" → Add
5. **+ Assign officer** (operation-level) → paste your officer ID → tick "In-Charge" → Assign
6. On the "Gate 1" checkpoint row → **+ Officer** → paste your officer ID → Assign (now you're on this specific gate)
7. **▶ Start Operation** → status: ACTIVE
8. **✓ Complete** → write closure notes → Mark Complete
9. **Plan PDF / Report PDF** to download

---

### Live monitoring — real-time demo (5 minutes)
**Open two browser windows side by side.**

1. **Window 1**: open `/monitor`
2. Pick **PATROL**, paste a patrol ID where you're assigned, click **Subscribe** → green badge
3. **Window 2**: also on `/monitor`, scroll down to the **Push your location** panel
4. Pick the same patrol ID, change lat/lng (e.g. 18.5400 / 73.8500) → **Push location**
5. **Window 1** instantly shows the location in the live feed — no refresh

This proves the full pipeline: backend stores in Redis + broadcasts via WebSocket + browser receives it instantly.

---

## 🔐 Permission / state rules you'll encounter

These rules are enforced by the backend. The UI hides buttons that would fail, but if you craft a request manually you'll still hit these:

| Action | Allowed when |
|---|---|
| Start a patrol/operation | Status is **PLANNED** |
| Complete | Status is **ACTIVE** |
| Cancel | Status is **NOT already COMPLETED** |
| Assign officer | Status is **PLANNED or ACTIVE** |
| Add checkpoint | Status is **PLANNED or ACTIVE** |
| Push location | You are **assigned** to that patrol/operation |
| Anything | You are **signed in** (JWT validated) |

If you violate any of these, the API returns an error and the UI shows a red banner with the reason.

---

## 🧠 What's running under the hood

```
┌─────────────┐    JWT     ┌──────────────┐
│  Browser    │ ─────────▶ │ Spring Boot  │
│  (Next.js)  │ ◀───JSON── │ /api/*       │
└─────────────┘            └──────┬───────┘
       ▲                          │
       │ STOMP/WebSocket          ▼
       │ /topic/locations  ┌──────────────┐
       └───────────────────│  Postgres    │
                           │  + Redis     │
                           └──────────────┘
```

- **Clerk** verifies your identity, issues a JWT every minute
- The frontend attaches that JWT to every API call
- **Spring Security** validates the JWT signature using Clerk's public key (JWKS)
- **Postgres** stores users, patrols, operations, checkpoints, audit log
- **Redis** stores live officer locations (with 1-hour TTL — expires automatically)
- **WebSocket (STOMP)** broadcasts location updates to subscribed dashboards
