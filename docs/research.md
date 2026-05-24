# CopMap — Research Notes on Police Operations

> This document captures how Patrolling, Bandobast, and Nakabandi work in real-world Indian police operations. The design of CopMap is anchored to these workflows — not abstract software ideas.

---

## 1. Patrolling

### What it is
Routine, scheduled movement of police personnel through assigned geographic areas — called **beats** — to maintain visibility, deter crime, respond to incidents, and collect ground-level intelligence.

### Modes
| Mode | Used for |
|---|---|
| Foot patrol | Markets, narrow lanes, sensitive localities |
| Mobile patrol (PCR van) | Wider city coverage, fast response |
| Motorcycle patrol | Traffic-heavy areas, quick reach |
| Plain-clothes patrol | Surveillance, anti-pickpocket teams |

### Who does what
| Role | Responsibility |
|---|---|
| **SHO / Inspector** (Station House Officer) | Plans the patrol roster for their police station |
| **Sub-Inspector (SI)** | Acts as beat in-charge; supervises foot/mobile beat |
| **Head Constable / Constable** | Executes the patrol on the ground |
| **Duty Officer at PCR** (Police Control Room) | Monitors live updates, assigns reactive tasks |

### Lifecycle of one patrol
1. **Plan** — SHO defines beat route, time window, officers, vehicle (if any).
2. **Assign** — Officers notified via roster/diary/app.
3. **Brief & Roll-Call** — Officers report at the station, get the plan.
4. **Execute** — Officers move along the route, marking checkpoints. Respond to any call from PCR.
5. **Live monitor** — PCR sees current location, last-checkpoint time.
6. **Report incidents** — Anything noteworthy is logged (FIR, complaint, observation).
7. **Close** — End-of-patrol report submitted; SHO signs off.

---

## 2. Bandobast

### What it is
**Bandobast** = "arrangement" in Urdu/Hindi. In police usage, it means **large-scale planned deployment** for managing crowds or risk at known events.

### Typical events requiring bandobast
- Festivals (Ganpati, Eid, Christmas, Diwali processions)
- Political rallies, public meetings
- Cricket matches, marathons
- VIP movement (PM, CM, foreign dignitary)
- Religious gatherings, processions
- Bandhs / strikes / pre-announced protests

### Scale
From ~50 personnel for a small event to **10,000+** for major events (e.g., Kumbh Mela, India–Pakistan match).

### Who plans / executes / monitors
| Role | Responsibility |
|---|---|
| **ACP / DCP** (Assistant / Deputy Commissioner) | Master plan: deployment chart, sector boundaries, reserve force, command structure |
| **Intelligence wing** | Inputs on threat level, expected crowd, sensitive points |
| **Inspector / SHO** | Sector officer — runs a sub-zone of the deployment |
| **SI / ASI** | Point in-charge — runs a single deployment point |
| **HC / Constable** | Stands at deployment point, manages crowd, alerts up the chain |
| **Control & Command Centre** | Live monitoring via CCTV, drones, mobile app, wireless |

### Lifecycle of a bandobast
1. **Plan** (days/weeks ahead) — sectors, points, manpower required, vehicles, equipment.
2. **Resource allocation** — Officers from multiple stations pulled in. Reserve force kept.
3. **Briefing** — Held at police lines or station; deployment chart issued.
4. **Roll-call & deployment** — Officers report at rendezvous, then move to assigned points.
5. **Live monitoring** — Control room watches CCTV feeds, location pings, alerts.
6. **Mid-event re-deployment** — If a sector flares up, reserve force pushed in.
7. **Close & debrief** — Stand-down, after-action report, lessons.

---

## 3. Nakabandi

### What it is
**Naka** = checkpoint/blockade. **Nakabandi** = setting up temporary checkpoints, usually on roads, to **inspect vehicles or intercept persons**.

### When it's done
| Trigger | Type |
|---|---|
| Routine night-time vehicle checks (drunk driving, no-helmet) | **Scheduled / preventive** |
| Hunt for a fleeing suspect after a crime alert | **Reactive / urgent** |
| Approach roads to a VIP convoy | **Protective** |
| Border / inter-state checkpoints | **Strategic / standing** |
| Festival or election period vehicle checks | **Special drive** |

### Planning timeline — much shorter than bandobast
- **Routine nakabandi**: planned hours ahead, part of daily roster
- **Reactive nakabandi**: planned in **minutes** after a control-room alert ("vehicle XYZ heading north — block highway exits")

### Who does what
| Role | Responsibility |
|---|---|
| **Control Room / SHO** | Triggers the nakabandi, picks checkpoint locations |
| **Mobile patrol teams** | Divert from current patrol to designated naka |
| **SI / ASI** | Naka in-charge: stops vehicles, decides escalation |
| **Constables** | Spike strips, barricades, lighting, traffic direction |
| **Wireless operator** | Relays vehicle descriptions, suspect alerts |

### Lifecycle of a nakabandi
1. **Trigger** — Either scheduled or fired from a crime alert.
2. **Pick points** — Strategic choke points (highway exits, junctions).
3. **Assign teams** — Nearest mobile units redirected.
4. **Set up** — Barricades, lights, spike strips. Naka active.
5. **Inspect** — Vehicles stopped, documents checked, suspect description matched.
6. **Escalate or close** — Suspect caught → arrest. Time up → stand down.
7. **Report** — Number of vehicles checked, fines issued, suspects detained.

---

## 4. What all three have in common — the abstract workflow

Despite the differences, every operation follows the same 6-stage pipeline:

```
[1. PLAN] → [2. ASSIGN] → [3. BRIEF] → [4. EXECUTE] → [5. MONITOR] → [6. CLOSE + AUDIT]
```

CopMap's backend models exactly these 6 stages as states on an **Operation** entity. Whether the operation is a Patrol, a Bandobast, or a Nakabandi, the state machine is the same — only the data shape differs.

This is a deliberate design choice: it lets us share infrastructure (assignment, tracking, alerts, PDF, audit) across operation types instead of building three parallel systems.

---

## 5. Indian Police Hierarchy (simplified for CopMap)

Real hierarchy is deep:
> Constable → Head Constable → ASI → SI → Inspector / SHO → ACP → DCP → Joint CP → Addl. CP → CP

For CopMap we collapse this into **3 application roles** (RBAC) — enough to model permissions cleanly without overfitting:

| App Role | Maps to ranks | What they can do in CopMap |
|---|---|---|
| **FIELD_OFFICER** | Constable, HC, ASI, SI | Receive assignments, share location, log check-ins, raise alerts |
| **STATION_OFFICER** | Inspector / SHO | Create operations, assign officers, monitor live, generate PDFs, close ops |
| **SUPERVISOR** | ACP / DCP and above | Read across all stations, generate cross-station reports, audit trail access |

**Why 3 roles, not 10?** Screening-task scope. The model is extensible — adding `TRAFFIC_OFFICER` or `INTEL_ANALYST` later is a row in a roles table, not a refactor.

---

## 6. References & cross-reading
- Bureau of Police Research and Development (BPR&D) — *Modernisation of Police Forces* publications
- Maharashtra Police Manual, Vol. III — Beat Patrolling
- CCTNS (Crime and Criminal Tracking Network & Systems) — NCRB documentation
- Dial 112 ERSS (Emergency Response Support System) integration architecture
- News reports & police press briefings on bandobast deployments (e.g., Ganesh visarjan, Kumbh, IPL finals)

> Note: Names and rank structures vary slightly by state. CopMap uses pan-India common rank terms.
