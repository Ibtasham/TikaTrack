# TikaTrack — 3-Minute Honest Hult Prize Demo Script

> **Rule:** Only describe capabilities that actually run live in front of judges. Clearly label illustrative calculators, browser-local prototype keys, and roadmap partnerships.

## 0:00 – 0:35 — Problem & Positioning
- *"TikaTrack is an offline-first family and community immunization continuity platform built for Bangladesh."*
- *"Paper EPI cards get lost or damaged, generic reminder apps fail offline or fabricate catch-up schedules, and frontline workers lack a structured queue to recover missed doses."*

## 0:35 – 1:25 — Live Family Core (Works 100% Offline)
1. Open **`/`** and toggle **EN ↔ বাং** to demonstrate bilingual UX.
2. Open **`/tracker`** and show **Simple Mode** (large-type next dose for low-literacy caregivers) and the **Printable Pocket EPI Card** (low-tech backup with QR).
3. Show **`/about`** Evidence Governance section: point directly to open policy conflicts (**`C-005`**, **`C-006`**) — *"Unlike generic AI chatbots, TikaTrack never invents catch-up intervals and explicitly flags items awaiting pediatrician sign-off."*

## 1:25 – 2:10 — Missed-Dose Recovery & Partner Workflow
4. Open **`/outreach`** (Missed-Dose Recovery Queue): click **Import overdue from family profiles**, log a follow-up attempt with barrier code (`travel_cost`, `fear_side_effects`), and note caregiver consent enforcement.
5. Open **`/partner`**: show the **local prototype** ECDSA P-256 issuer key & dose countersigning workflow, printable bilingual clinic enrolment QR poster, and **PII-redacted donor CSV export**.
   - *Be explicit:* *"Browser-local keys demonstrate the cryptographic contract; production clinic recognition uses server-side key custody and formal governance."*

## 2:10 – 2:45 — Centre Honesty & Measured Impact
6. Open **`/centres`**: show honest **Directory listed** provenance vs. **Independently verified** filtering (avoiding un-audited verification claims).
7. Open **`/impact`**: show **Anonymized Continuity Telemetry** (zero-state until pilot rows exist, k-anonymity floor `n >= 5`) cleanly separated from the **Illustrative Scenario Calculator**.

## 2:45 – 3:00 — Next Milestones (Ask)
- Complete pediatrician/EPI sign-off using `docs/CLINICAL-SIGN-OFF-CHECKLIST.md`.
- Run a 12-week, consent-based clinic + community outreach pilot measuring real overdue-to-verified recovery.
- Validate willingness to pay for the B2B2C clinic/NGO dashboard and sponsored enrolment cohorts.
