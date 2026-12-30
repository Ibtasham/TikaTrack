# TikaTrack Proposed Field Pilot Protocol (8–12 Weeks)

> **Status: Proposed Plan — Not Executed.**
> All target ranges below are planning parameters to be finalized with host partners and ethics reviewers prior to launch.

## 1. Pilot Strategy & Catchment Design

- **Proposed Geography**: One accessible geographic catchment in Bangladesh (for example, a single urban/peri-urban ward paired with one cooperating clinic or NGO outreach team, so the project team can support weekly in-person check-ins without heavy travel overhead).
- **Proposed Duration**: **8–12 weeks** (baseline structure below maps a 10-week core schedule; adjust to 8 or 12 weeks to align with local EPI outreach session cycles).
- **Why One Catchment**: A single small catchment reduces operational risk, allows fast bug/translation iteration in Bangla, and tests whether the caregiver -> CHW -> vaccination centre continuity loop actually works offline before attempting multi-district scale.
- **What This Pilot Does *Not* Do**:
  - It does not replace or imitate Bangladesh's official DGHS/EPI registry.
  - It does not provide medical diagnosis, prescribing, or unverified catch-up advice.
  - It does not constitute a randomized controlled trial (RCT) and cannot prove causal impact on mortality, morbidity, or lives saved.

### Proposed Timeline (10-Week Example)

| Phase | Weeks | Core Activities |
| --- | --- | --- |
| Preparation & Approvals | Before Week 1 | Ethics/permission clearance, partner MOU, CHW orientation, Bangla wording check, clear demo data |
| Baseline & Enrolment | Weeks 1–2 | Informed consent, baseline questionnaires, assisted household enrolment (`/outreach`), record initial provenance |
| Active Continuity Loop | Weeks 3–8 | Offline scheduling, upcoming/follow-up task coordination, weekly monitoring, bug/UX triage, stakeholder interviews |
| Endline & Synthesis | Weeks 9–10 | Follow-up questionnaires, card-review reconciliation, commercial price-testing debrief, draft Completion Report |

## 2. Research Objectives

1. **Usability & Accessibility**: Assess whether Bangladeshi caregivers (including low-end Android users and lower-literacy households) and CHWs can reliably navigate TikaTrack in Bangla with intermittent or zero connectivity.
2. **Operational Feasibility**: Measure whether CHWs can register consenting households, classify vaccination history provenance accurately, log follow-up attempts without duplicating tasks, and resolve overdue follow-ups.
3. **Record Continuity & Verification**: Measure what share of enrolled child records move from *unknown* or *caregiver-reported* status to *worker-recorded*, *card-reviewed*, or *partner-confirmed* status over 8–12 weeks.
4. **Commercial Viability Discovery**: Test concrete payer assumptions (budget holder, approval chain, price sensitivity, expected measurable value) with clinics, vaccination centres, and NGOs — without assuming willingness to pay.
5. **Failure Mode Identification**: Document offline sync gaps, notification limitations (e.g., lack of SMS/voice gateway), stockouts, relocation loss, and confusing Bangla medical terms.

## 3. Participant Groups & Eligibility

### A. Parents & Caregivers
- **Include**: Adult parent or legal guardian (18+) residing in the pilot catchment, caring for at least one child eligible for routine EPI immunization, able to provide informed consent in Bangla or English.
- **Exclude**: Caregivers unable or unwilling to provide consent, households outside the catchment area without a participating follow-up worker, or situations where participation could cause distress or risk.
- **Target Sample (To Be Finalized)**: `[TBD — e.g., 30–60 households depending on partner capacity & ethics approval]`

### B. Community Health Workers (CHWs)
- **Include**: Active frontline workers assigned to the pilot catchment by a participating clinic or NGO, authorized to conduct immunization reminders or household follow-ups.
- **Target Sample**: `[TBD — e.g., 4–10 workers]`

### C. Pediatric Clinics, Vaccination Centres & NGO Personnel
- **Include**: Clinic managers, pediatricians, nurses, immunization desk coordinators, or NGO programme officers responsible for scheduling, follow-up, reporting, or procurement.
- **Target Sample**: `[TBD — e.g., 3–6 organizations / sites]`

## 4. Measurement Protocol (Aligned with `/impact` Dashboard)

All quantitative tracking must use the exact definitions implemented in `src/lib/impactIntelligence.ts` and exported from `/impact`:

### Predefined KPIs

| KPI | Formula | Verification Rule | Primary Limitation |
| --- | --- | --- | --- |
| **Follow-up completion rate** | Completed eligible tasks ÷ Eligible follow-up tasks | Excludes cancelled tasks and mere reminder views | Completing contact does not confirm a dose was given |
| **On-time vaccination completion** | Verified on-time doses ÷ Eligible recorded due doses | Counts only `worker_recorded`, `card_reviewed`, or `partner_confirmed` | Unrecorded visits outside pilot sites cause under-counting |
| **Missed-dose recovery rate** | Flagged children with later verified dose ÷ Flagged overdue children | Requires verified dose recorded after overdue task | Relocation or external vaccination appears unrecovered |
| **Contact success rate** | Households reached ÷ Households with ≥1 logged attempt | Requires actual logged attempt; passive alerts excluded | Dependent on consent to share reachable contact info |
| **Record verification rate** | Card/worker-verified children ÷ Children needing verification | Acceptable sources: `official_card_verified` or `chw_recorded` | Lost paper EPI cards depress this ratio |
| **Worker productivity** | Completed follow-ups ÷ Active workers with logged activity | Descriptive operational measure — **never** a quota | Rural distance and stockouts heavily influence volume |

### Separated Evidence Levels (Never Collapsed)

Every report must present these four counts **separately**:
1. **Caregiver-reported** (`caregiver_reported`)
2. **Worker-recorded** (`worker_recorded`)
3. **Card-reviewed** (`card_reviewed`)
4. **Partner-confirmed** (`partner_confirmed`)

Missing or unentered history must **never** be automatically classified as "zero-dose".

### Privacy & Small-Group Suppression

- No child names, guardian phone numbers, NIDs, birth registration numbers, or precise GPS coordinates inside analytical events or exported reports.
- Any geographic or subgroup cell with fewer than **5 children** (`MIN_K_ANONYMITY_COHORT = 5`) must be suppressed (`<5`) in shared or public reports.

## 5. Methodological Limitations (Must Appear in All Findings)

- **No Causal Attribution**: A single-catchment before-and-after pilot cannot prove TikaTrack caused any change in immunization rates. Concurrent government campaigns, weather, school holidays, vaccine supply disruptions, and observer effects may drive observed differences.
- **Selection Bias**: Households willing to join a pilot and clinics willing to host it may differ systematically from harder-to-reach populations.
- **Self-Report & Recall Bias**: Caregiver-reported dates without an official EPI card may contain recall errors.
- **Channel Constraints**: Unless SMS/WhatsApp/voice gateways are formally configured during the pilot, reminder effectiveness reflects in-app/local notifications, calendar exports, and CHW calls — not automated SMS delivery.

## 6. Proposed Operational Cost Tracking Categories

Record **actual** spend weekly in [`WEEKLY-MONITORING-TEMPLATE.md`](./WEEKLY-MONITORING-TEMPLATE.md):

| Cost Category | Planned Budget (BDT / USD) | Notes |
| --- | --- | --- |
| Printed consent forms, EPI reference cards & clinic posters | `[TBD]` | Paper backup for offline/low-literacy access |
| CHW transport / mobile data stipend | `[TBD]` | Local catchment travel & sync connectivity |
| Training & onboarding workshop | `[TBD]` | Refreshments, printed guides |
| Hosting / optional notification gateway (if enabled) | `[TBD]` | Record zero if running free/local tier |
| Monitoring & translation review | `[TBD]` | Bangla clinical & plain-language review |
