# BACKEND ENGINEER – SCREENING TASK

## Important – Read Carefully

This task is intentionally open-ended.

- There is no fixed scope.
- We are not judging the quantity of code.
- We are judging understanding, approach, and execution quality.
- You are expected to research police operations:
  - Patrolling
  - Bandobast
  - Nakabandi
- You may use AI tools, but generic or copied content will be rejected.
- Clear thinking matters more than feature count.

---

# Mandatory Submission Instructions

Candidates must submit the completed task **via email only**.

**Submission Email:** `hr@copmap.in`

Candidates must ensure that their submission email clearly contains:

- Full Name
- Contact Details
  - Email
  - Phone Number
- Public GitHub Repository
- README explaining:
  - Problem understanding
  - Architecture
  - Trade-offs
  - What you implemented vs skipped
  - Diagrams:
    - Architecture
    - Database
    - Flows
- Postman Collection / API Documentation (where applicable)
- Clear Docker run instructions
- Short explanation video (**5–10 minutes**) (link)
- Resume (**PDF**)

---

# Problem Statement

CopMap supports two core police operations:

1. **Patrolling**
2. **Bandobast / Nakabandi**

Design and implement a backend system that supports these two operations as **real police workflows**, not just features.

You are expected to research how these operations work in real life before designing the system.

---

# What You Must Do

## 1. Research & Understanding (Mandatory)

Briefly explain:

- What patrolling is
- What bandobast / nakabandi is
- How officers are assigned
- Who plans
- Who executes
- Who monitors

> Keep this short and factual.

---

## 2. Actor & Role Design

Identify and define actors such as:

- End-user officer
- Station officer / planner
- Any supervisory role (if needed)

Define:

- Login / authentication assumptions
- Role-based access
- Who can create operations
- Who can assign operations
- Who can monitor operations
- Who can close operations

---

## 3. System Design (Core Evaluation)

Design a backend system covering:

### Functional Areas

- Planning
  - Creating patrols
  - Creating bandobast operations

- Assignment of officers

- Live monitoring

- Alerts / notifications

- PDF generation
  - Plan
  - Report

- Closure and audit trail

### Deliverables

- Architecture diagram
- Service boundaries (microservices)
- API contracts (how frontend will consume them)
- Redis usage
  - Where and why
- Real-time mechanism
  - WebSocket
  - Polling
  - Events

---

## 4. Data Design

Design database schemas for:

- Users
- Patrols
- Bandobast
- Assignments
- Location tracking
- Alerts / events

> You don’t need perfection — clarity matters.

---

## 5. Implementation (Your Choice)

You may implement:

- One full feature

**OR**

- One service

**OR**

- One end-to-end flow

But it must be:

- Clean
- Correct
- Scalable in concept

### Requirements

- Spring Boot
- Dockerized service
- Redis usage
- Proper API design
- Postman collection

---

## 6. Bonus (Optional)

Additional features:

- Notification channel:
  - Email
  - FCM
  - Mock WhatsApp
  - Logs
- Basic test cases
- Simple authentication implementation

---

# How We Evaluate Backend Candidates

We compare candidates on:

- Product understanding
- API design quality
- Architecture clarity
- Data modeling
- Code quality *(not size)*
- How well frontend usage is considered
- README clarity
- Explanation video clarity

---