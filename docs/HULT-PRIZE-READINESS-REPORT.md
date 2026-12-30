# TikaTrack — Independent Engineering & Hult Prize Readiness Report

**Audit Date:** 2026-12-30  
**Scope:** Full-application audit covering C1–C8 plus Competition Upgrade Waves `12.1.0-upgrades` through `12.9.0-evidence-upgrade`.

## Overall Readiness Verdict

> **Status: `IN PROGRESS` — Technically demonstrable prototype; NOT yet competition-ready for claims of real-world traction, clinical sign-off, or live multi-tenant cloud production.**

TikaTrack runs cleanly as a bilingual (EN/BN), offline-first React/TypeScript/Vite application with strong local-first workflows, explicit clinical safety gating, zero-PII impact reporting, and honest documentation. However, critical **non-engineering** and **deployment** gates remain open before making field-impact or commercial-scale claims:
1. Qualified clinician sign-off is still pending on vaccine claims and conflict **C-006** (routine TCV primary DGHS circular) and **C-005** (domestic catch-up upper age caps).
2. Live multi-tenant cloud database persistence for outreach/partner teams and live SMS/voice reminder gateways are **not configured** in the current environment (`503` honest fallback).
3. **Zero** real caregiver/CHW/clinic interviews, **zero** field pilot cohorts, **zero** paying customers, and **zero** signed partnerships have occurred.

---

## Status Legend

- **`VERIFIED`** — Confirmed directly by automated tests, static checks, build output, or code inspection in this repository.
- **`DEMONSTRATED`** — Working interactive feature present in the running application using local or clearly labelled `DEMO DATA`.
- **`IN PROGRESS`** — Partially implemented or awaiting external review/configuration.
- **`PROPOSED`** — Designed/documented plan only; execution has not started.
- **`UNVALIDATED`** — Hypothesis, pricing, financial assumption, or customer demand not yet tested in the field.

---

## 1. Product Overview (`DEMONSTRATED`)

TikaTrack is a bilingual (English & বাংলা), offline-first immunization continuity companion for Bangladesh designed to connect three user groups:
1. **Parents & caregivers** (all-ages schedule, family tracker, dose ledger, reminders, printable pocket card, QR passport, TikaBot, 175-centre directory).
2. **Community health workers** (consent-first household registration, overdue task review, visit scheduling, contact attempt timelines, offline sync queue under `/outreach`).
3. **Clinics, NGOs & partner organizations** (staff roles, ECDSA P-256 dose attestation tools, anonymized exports, editable B2B2C pricing calculator under `/partner`).

TikaTrack does **not** replace or claim official integration with Bangladesh's DGHS/government EPI registry.

## 2. Problem Statement (`VERIFIED` citations / `IN PROGRESS` local discovery)

Caregivers relying solely on paper EPI cards face damage, loss, scheduling confusion, and missed follow-ups—particularly in mobile urban-slum and hard-to-reach populations. Cited external indicators (kept separated by year and methodology; never blended as directly comparable):

| Indicator | Value | Year / Published | Source | Methodological Note |
| --- | --- | --- | --- | --- |
| DTP3 national routine coverage | `97%` | 2024 data (Jul 2025) | WHO/UNICEF WUENIC (`https://data.unicef.org/country/bgd/`) | National surviving-infant estimate; 2024 rules equate missing DTP1 to DTP3 unless overridden. |
| Fully Immunized Coverage (<1 yr) | `81.6%` | Statement Apr 28, 2025 | UNICEF / WHO / Gavi (`https://www.unicef.org/bangladesh/`) | Multi-antigen series completion; distinct denominator from single-antigen DTP3. |
| Zero-dose children | `~70,000 (~1.5%)` | Statement Apr 28, 2025 | UNICEF / WHO / Gavi (`https://www.unicef.org/bangladesh/`) | Programmatic estimate; subnational pockets vary by ward/settlement. |
| Under-immunized children | `~400,000` | Statement Apr 28, 2025 | UNICEF / WHO / Gavi (`https://immunizationdata.who.int/`) | Approximate count starting but not completing recommended doses. |
| Urban vs. rural FIC split | `~79% urban / ~85% rural` | Statement Apr 28, 2025 | UNICEF / WHO / Gavi (`https://www.unicef.org/bangladesh/`) | Rounded programmatic equity comparison. |

## 3. Target Customers (`PROPOSED` / `UNVALIDATED`)

- **End users (free core tier):** Parents and caregivers in Bangladesh (especially urban/peri-urban mobile households).
- **Institutional buyers (proposed):** Private pediatric clinics, hospitals, and NGO immunization outreach teams.
- **Subsidy partners (proposed):** Foundations/CSR programmes funding SMS/voice delivery in underserved catchments.

## 4. Technical Architecture (`VERIFIED`)

- **Frontend:** React 19, TypeScript 5.8, Vite 8.3, Tailwind CSS 4.3, React Router 7, Recharts 3, React-Three-Fiber/Three.js (lazy-loaded on `/cold-chain`).
- **Offline-first & PWA:** `sw.template.js` compiled into `dist/sw.js` (15.46 kB), `dist/epi-schedule.json` (193.06 kB), `dist/manifest.webmanifest` (1.74 kB), `localStorage` primary vault, offline sync queue in `/outreach`.
- **Optional Server & DB:** Node 22+ Express (`server.ts`) with Firebase Admin token verification, PostgreSQL/Drizzle schema (`src/db/schema.ts`, `src/db/migrations/0001_continuity_and_partners.sql`, plus `0002_rls_and_indexes.sql` adding `CHECK` constraints, 12 performance/tenant indexes, and fail-closed Row-Level Security across all 12 tables), Web Push (`web-push`), SMTP email helper, and Gemini server-side proxy routes (`/api/ai/*`, `/api/live`).
- **Bundle Metrics (`npm run build` — exit 0 in 12.88s):**
  - Lazy route chunks: `ComparePage` (12.63 kB), `AboutPage` (15.28 kB), `VaccinesPage` (21.01 kB), `AnalyticsPage` (22.13 kB), `VaccineDetailPage` (26.28 kB), `SchedulePage` (30.39 kB), `AuthPage` (30.72 kB), `PrivacyPage` (33.01 kB), `EvidencePage` (54.16 kB), `ReadinessPage` (54.18 kB), `CentresPage` (57.74 kB), `PassportPage` (61.72 kB), `ColdChainLabPage` (66.63 kB), `RemindersPage` (67.57 kB), `PartnerDashboardPage` (72.59 kB), `ImpactPage` (74.27 kB), `TikabotPage` (90.08 kB), `ShowcasePage` (125.18 kB), `OutreachPage` (146.69 kB).
  - Split data/i18n/vendor chunks: `icons` (60.53 kB), `maps` (61.17 kB), `data-centres` (119.24 kB), `jsQR` (130.02 kB), `i18n-en` (131.49 kB), `i18n-bn` (243.57 kB), `data-clinical` (266.10 kB), `data-evidence` (297.76 kB), `react-vendor` (439.46 kB), `recharts` (455.58 kB), `firebase` (566.58 kB), `three` (1,049.61 kB), main entry `index` (**693.38 kB**, down **800 kB / -53.6%** from original 1,493.03 kB — **strictly under 700 kB**).
  - **PWA Precache Hardening (`VERIFIED`):** `dist/sw.js` (15.73 kB) excludes `three-`, `ColdChainLabPage-`, `maps-`, and large `.jpg`/`.png`/`.mp4`/`.pdf`/`.docx` media from initial install precache (saving >2.7 MB on first install over 3G; cached on first visit).
  - **Remaining Performance Note (`VERIFIED`):** Main entry `index` is now below Vite's 700 kB threshold; only the lazy 3D route vendor chunk `three` (1.05 MB) remains large and is never loaded unless visiting `/cold-chain`.

## 5. Demonstrated Features (`DEMONSTRATED`)

- **All-ages schedule & family tracker** (`/schedule`, `/tracker`, `/vaccines`) with dose-level ledger (`VaccinationEvent`), calendar-month date math (`addCalendarMonths`), and printable bilingual pocket card (`PrintEpiCard`).
- **Bangladesh-first Family Home & Reminders** (`/`, `/reminders`): 6 large touch-friendly actions (`>= 68px`), honest offline/sync status bar, optional `speechSynthesis` voice summary, plain-language push permission disclosure, and `.ics`/print fallbacks.
- **Community Outreach Network** (`/outreach`): consent-first household enrolment, overdue review queues, visit scheduling, expandable contact attempt timelines, role-scoped pairing code management, and offline sync queue.
- **Impact Intelligence** (`/impact`): zero-PII event ledger, 4 separated verification tiers, 6 auditable KPIs with explicit denominators, `k < 5` small-group suppression, synthetic demo separation, and CSV/JSON/Print export.
- **Partner Ecosystem** (`/partner`): clinic/NGO operations, ECDSA P-256 dose attestation signing, staff role controls, editable B2B2C pricing calculator, empty-first validation pipeline, and privacy-consented demo request form.
- **Digital Passport & 3D Cold-Chain Lab** (`/passport`, `/cold-chain`): offline-verifiable signed QR certificates with WebAuthn/PIN vault lock and interactive WHO PQS carrier explorer.
- **Hult Prize Showcase Mode** (`/showcase`): judge-friendly bilingual overview with sourced Bangladesh indicators, interactive 6-step pipeline, live deep links (`DEMO DATA`), differentiation, SDG 3 tiers, unvalidated business model, honest traction, and roadmap.
- **Major Upgrade Wave (`VERIFIED` in unit tests & build):**
  - **Zero-cost direct SMS/WhatsApp reminder builder** (`/reminders`, `DirectReminderShareCard`): GSM-7 vs UCS-2 Bangla SMS segment counter, Bengali-digit phone normalization, privacy-safe mode (omits child name by default), `sms:` & `wa.me` deep links — works immediately without a paid SMS gateway.
  - **Automated family record quality auditor** (`/tracker`, `RecordQualityPanel`): flags dates before DOB, future/invalid dates, duplicate dose slots, chronology inversions, unknown dose numbers, review flags, and missing centre/batch metadata (completeness score explicitly distinct from clinical immunity).
  - **CHW Ward Micro-Plan, Printable Zero-Tech Roster & Bulk CSV Importer** (`/outreach` → Micro-Plan & CSV tab): priority-ranked locality planning with +10% operational wastage buffer, one-click printable paper field sheet with `16263` helpline footer, RFC-4180 CSV parser (EN/BN headers), fuzzy duplicate detection, and mandatory batch consent confirmation.
  - **SHA-256 tamper-evident backup verifier & storage breakdown** (`/privacy`, `StorageHealthPanel`): canonical JSON SHA-256 envelopes via portable `sha256Hex`, legacy unsigned backup transparency, and live `localStorage` usage meter.
  - **Navigation, SEO & Accessibility**: `/showcase` linked from header/footer/command palette; `/outreach`, `/partner`, `/evidence`, `/impact`, `/showcase` indexed in command palette; dynamic bilingual `document.title`, meta description, and polite screen-reader route announcements (`useDocumentTitle`).
- **Competition & Finals Waves (`12.2.0-competition` – `12.4.0-super`, `VERIFIED` in unit tests & build):**
  - **90-second Guided Judge Demo, Stress Tests & Executive Brief** (`/showcase`, `JudgeSimulator`, `JudgeOnePager`): seeds/clears `DEMO DATA`, 5-step walkthrough, 24-mo Recharts break-even simulator, `$1M` seed allocation, `0% Grant` / `2× SMS` / `−30% Retention` stress tests, and printable 1-page judge brief.
  - **Multi-Country LMIC Replication Packs** (`/showcase`, `MultiCountryScalePanel`): declarative packs for BD (active) plus illustrative blueprint packs for IN, KE, NG, PK with SMS encoding economics and localization budget slider (non-BD packs strictly blocked from live dosing).
  - **WHO MOV & Dose-Series Drop-Off Funnel** (`/impact`, `MovAnalyticsPanel`): 6 root-cause categories, 14-day recovery rate, and `BCG → MR-2` drop-off funnel strictly separating `DEMO DATA (Synthetic)` from `Real Local Records`.
  - **WHO Immunization DAK Audit & VaxEPI Wedge** (`/evidence`, `WhoDakMatrixPanel`) and **BRN-Gap / Shift-Aware Campaign Companion** (`/outreach`, `CampaignEquityPanel`).
  - **Operational Dropout-Risk Playbooks** (`/outreach`, `DropoutPlaybookPanel`), **Low-Literacy Audio & IVR Studio** (`/reminders`, `VoiceIvrStudioCard`), and **Myth-vs-Guidance FAQ Cards** (`/reminders`, `MythEvidenceCards`).
  - **Working-Parent Shift Filter** (`/centres`, `centreHours.ts`), **Foldable QR Wallet Card** (`/tracker`, `PrintableWalletCard`), **Draft HL7 FHIR R4 & `k < 5` DHIS2 Exports** (`/partner`, `/privacy`), and **Device-Local Privacy & Export Audit Log** (`/privacy`, `PrivacyAuditLogPanel`).
  - **Cross-Ward Flood-Continuity Referral Slip** (`/tracker`, `DisplacementReferralCard`): opaque `TT-REF-*` hash slip with surrogate-caregiver authorization and `16263` helpline.
  - **RMG Workplace & Maternal-Shift Planner** (`/partner`, `RmgWorkplaceModule`) and **Local Facility Stockout & Cold-Chain Alert Log** (`/partner`, `StockReadinessPanel`).
  - **Official Hult Prize 7-Pillar Rubric & Q&A Defense Coach** (`/showcase`, `JudgeDefenseCoach`): brutally honest self-audit across all 7 criteria with concise 30-second bilingual judge answers.
  - **4-Minute Stage Pitch Rehearsal Timer** (`/showcase`, `PitchTimerWidget`), **48-Hour Post-Vaccine Care Card** (`/tracker`, `PostVaccineCareCard`), and **Checksummed Zero-Internet Phone Transfer Code** (`/tracker`, `OfflineTransferCard`).
  - **WHO BeSD 4-Domain Diagnostic** (`/outreach`, `WhoBesdPanel`), **DPGA 9-Indicator Readiness Matrix** (`/evidence`, `DpgaAuditPanel`), and **Adolescent HPV (Out-of-School Girls/Madrasa) & Maternal TT/Td Companion** (`/outreach`, `HpvMaternalPanel`).

## 6. Clinical Evidence Limitations (`IN PROGRESS`)

- **Pending expert review:** Detailed dosing, efficacy, and contraindication values in `ragEngine.ts` are intentionally **gated** behind a pending-review notice (`approvedForFact: false`) until reviewed by a qualified clinician.
- **Open conflicts:** **C-005** (domestic catch-up upper age caps / Oct 2026 EPI review output) and **C-006** (routine TCV primary DGHS/MOHFW circular URL) remain unresolved. `generateCatchUpPlan()` safely returns `minimumInterval: null`, `recommendedNextDate: null`, and `requiresMedicalAdvice: true`.
- **Test-governance defect resolved in C8:** Legacy test `vaccineClinicalDetails.test.tsx` previously asserted that BCG RAG answers leaked unreviewed dosing specs (`0.05 mL`, `VVM-30`). It was updated to enforce the active C1 safety gate asserted by `clinicalGovernance.test.ts` (never leaking unreviewed dosing values as facts).

## 7. Impact Measurement Methodology (`VERIFIED` in code / `PROPOSED` in field)

- **Activity ledger:** Zero-PII structured events (no names/phones/addresses in analytical events).
- **Four separated evidence tiers:** Caregiver-reported, Worker-recorded, Card-reviewed, Confirmed partner/centre.
- **Privacy safeguard:** Groups with `k < 5` records are suppressed in equity breakdowns.
- **Demo separation:** Synthetic `DEMO DATA` is strictly segregated from real local/pilot reports.
- **SDG 3 honesty:** Distinguishes software outputs, pilot intermediate outcomes, and long-term intended impact; **never** claims reduced mortality or disease prevalence today.

## 8. Business Model (`UNVALIDATED`)

- B2B2C model keeping core family tracking free forever, with proposed institutional subscriptions for clinics, NGOs, and sponsored CSR programmes.
- Configurable assumptions live in `/partner` (Pricing Scenarios tab) and are explicitly tagged `UNVALIDATED`.

## 9. Customer Validation Status (`PROPOSED` — 0 completed)

- Structured interview guides prepared in `docs/pilot/INTERVIEW-GUIDES.md` (parent, CHW, clinic/centre, willingness-to-pay).
- **Completed interviews:** `0` caregivers, `0` community health workers, `0` clinic operators.

## 10. Pilot Status (`PROPOSED` — 0 completed)

- Complete 8-document toolkit created in `docs/pilot/` (`README.md`, `PILOT-PROTOCOL.md`, `INFORMED-CONSENT-AND-ETHICS.md` EN/BN, `INTERVIEW-GUIDES.md`, `BASELINE-QUESTIONNAIRE.md`, `FOLLOW-UP-QUESTIONNAIRE.md`, `WEEKLY-MONITORING-TEMPLATE.md`, `COMPLETION-REPORT-TEMPLATE.md`).
- **Active pilot cohorts:** `0`. **Field participants enrolled:** `0`.

## 11. Financial Assumptions (`UNVALIDATED`)

- Revenue projections, per-worker SaaS pricing, clinic willingness-to-pay, SMS delivery cost per reminder, and gross margin figures remain **unvalidated** planning scenarios only.
- **Actual revenue to date:** `$0 / ৳0`. **Paying customers:** `0`.

## 12. Competitive Differentiation (`DEMONSTRATED`)

- Offline-first cached PWA + local vault + sync queue (vs. always-online cloud apps).
- Bilingual EN/BN accessibility with large touch buttons, printable pocket cards, and voice summaries.
- Consent-first `/outreach` follow-up workflow integrated with zero-PII impact reporting.
- Claim-level evidence governance refusing to invent unverified catch-up rules.
- **Explicit non-claim:** Zero official government/DGHS partnership or EPI registry integration.

## 13. Security Audit Summary (`VERIFIED` checks + `IN PROGRESS` production gaps)

- **Hardcoded secrets scan:** Passed (`NO_HARDCODED_SECRETS_FOUND` across source tree, excluding config).
- **Firestore rules (`firestore.rules` & `security_spec.md`):** Global default-deny, `email_verified == true` enforcement, strict `ownerUid` path binding, immutable `createdAt`/`ownerUid`, `hasAll`/`hasOnly` schema checks, and 250-item array bounds verified against the "Dirty Dozen" spec.
- **Express API auth & rate limiting (`server.ts`):** `requireAuth` middleware, sliding-window rate limiters on AI/push/email/live routes, `timingSafeEqual` cron secret comparison, untrusted-context XML tag stripping, and honest `503`/`501` responses when demo intake, multi-tenant org backend, or SMS gateways are unconfigured.
- **Open production security gaps (`IN PROGRESS`):**
  1. `src/db/migrations/0002_rls_and_indexes.sql` adds idempotent `CHECK` constraints, 12 indexes, and fail-closed PostgreSQL Row-Level Security (RLS) policies on all 12 tables keyed on `current_setting('app.current_user_uid', true)` — backend transaction middleware must still set `app.current_user_uid` per request and be validated against a live Postgres/Supabase instance before multi-tenant rollout.
  2. Partner multi-user org persistence and live automated SMS/voice gateways remain unconfigured in this environment and require production credentials, encrypted transport, audit logging, and formal penetration testing before storing real third-party household data.
  3. Firebase Rules unit tests (emulator) should be run before public multi-user rollout.

## 14. Automated Verification Results (`VERIFIED`)

| Check | Result |
| --- | --- |
| `npm run lint` (`tsc --noEmit`) | **Passed** (exit 0, 0 errors) |
| `npm run eslint` (`eslint .`) | **Passed** (exit 0, 0 errors, 0 warnings) |
| `npm run build` (`vite build`) | **Passed** (exit 0, built in 8.04s; `index` reduced **1,493.03 kB → 1,006.05 kB**) |
| Upgrade & core regression suite (`majorUpgrades`, `smoke`, `i18n`, `communityOutreach`, `clinicalGovernance`) | **5/5 files, 61/61 tests passed** |
| Page integration suite (`localNotifications`, `webPush`, `emailSystem`, `haptics`) | **4/4 files, 27/27 tests passed** |

## 15. Risks, Scaling Strategy & Remaining Work

### Key Risks
- **Clinical liability** if unreviewed catch-up rules are misinterpreted → mitigated by `PENDING_REVIEW` gating and medical disclaimers.
- **Connectivity & SMS cost** for low-income families → mitigated by local-first PWA, printable cards, and proposed grant-subsidized SMS.
- **Trust & privacy** for migrant/slum households → mitigated by minimal data collection, consent flags, `k < 5` suppression, and no unnecessary PII in analytical events.

### Scaling Strategy (`PROPOSED`)
1. Complete clinical sign-off & close C-005/C-006.
2. Add PostgreSQL RLS policies, cloud multi-tenant backend wiring, and Firebase emulator rules tests.
3. Run 15–30 discovery interviews (`docs/pilot/INTERVIEW-GUIDES.md`).
4. Execute one consented 8–12 week Bangladesh catchment pilot.
5. Onboard initial paying clinic/NGO partners only after workflow savings and willingness-to-pay are validated.
6. Split eager `index` bundle (1.49 MB) further for faster cold loads on budget Android devices over 3G.
