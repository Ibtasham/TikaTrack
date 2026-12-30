/* ---------------------------------------------------------------------------
 * English strings for the Hult Prize Showcase Mode (/showcase).
 * Kept in strict key parity with showcase.bn.ts.
 * ------------------------------------------------------------------------- */
import type { TranslationDictionary } from '../types';

export const en: TranslationDictionary = {
  'showcase.eyebrow': 'Hult Prize Showcase Mode · Bangladesh Immunization Continuity',
  'showcase.title': 'Every child deserves to complete their vaccination journey.',
  'showcase.subtitle':
    'TikaTrack connects families, community health workers and vaccination providers to improve immunization follow-up through accessible, bilingual and offline-first technology.',
  'showcase.backToApp': 'Return to Main App',
  'showcase.openDemo': 'Explore Live Product',
  'showcase.syntheticBanner':
    'SYNTHETIC DEMO ENVIRONMENT — Walkthrough screens use illustrative demo or local device data. No real patient records, field pilot results, or official DGHS integration are claimed.',

  // Problem
  'showcase.problem.eyebrow': '01 · Verified Bangladesh Context',
  'showcase.problem.title': 'High national averages still leave last-mile gaps',
  'showcase.problem.subtitle':
    'Indicators below come from different reporting mechanisms and years. They are shown with exact methodological notes and are not treated as directly interchangeable.',
  'showcase.problem.colIndicator': 'Indicator',
  'showcase.problem.colValue': 'Exact value',
  'showcase.problem.colYear': 'Year / Published',
  'showcase.problem.colSource': 'Source & note',
  'showcase.problem.methodWarning':
    'Methodological caution: WUENIC estimates (e.g., DTP3) model national coverage for surviving infants, while Full Immunization Coverage (FIC) reflects completion of the multi-antigen series and urban/rural equity splits come from programmatic surveys/releases. Do not subtract or average across different years or definitions.',

  // Solution
  'showcase.solution.eyebrow': '02 · End-to-End Continuity Flow',
  'showcase.solution.title': 'Six connected steps from enrolment to verified outcome',
  'showcase.solution.subtitle':
    'Select any step below to inspect how TikaTrack coordinates families, community health workers, and providers inside one bilingual, offline-first codebase.',
  'showcase.solution.openStep': 'Open live screen',
  'showcase.solution.step1Title': 'Household registration',
  'showcase.solution.step1Body':
    'Consent-first assisted registration captures only minimum necessary details (preferred name/identifier, DOB or approximate age, locality, optional guardian contact) and generates a printable backup.',
  'showcase.solution.step2Title': 'Family vaccination schedule',
  'showcase.solution.step2Body':
    'All-ages Bangladesh EPI and lifespan milestones calculate due, due-today, and overdue windows from one versioned schedule without inventing unsupported catch-up intervals.',
  'showcase.solution.step3Title': 'Accessible reminder',
  'showcase.solution.step3Body':
    'Local browser alerts, downloadable .ics calendar files, printable pocket EPI cards, and optional voice summaries help families remember visits. Live SMS/voice gateways remain unconfigured.',
  'showcase.solution.step4Title': 'Worker follow-up',
  'showcase.solution.step4Body':
    'Community health workers manage assigned households, overdue review queues, visit schedules, and contact attempt histories inside /outreach with an offline sync queue.',
  'showcase.solution.step5Title': 'Vaccination outcome recording',
  'showcase.solution.step5Body':
    'Doses are recorded with explicit verification tiers—caregiver-reported, worker-recorded, card-reviewed, or confirmed partner/centre—keeping evidence quality transparent.',
  'showcase.solution.step6Title': 'Impact measurement',
  'showcase.solution.step6Body':
    'An auditable, zero-PII event ledger separates real continuity KPIs from synthetic demos and suppresses small groups (k < 5) to protect household privacy.',

  // Product Demo
  'showcase.demo.eyebrow': '03 · Live Product Demonstration',
  'showcase.demo.title': 'Inspect the working application',
  'showcase.demo.subtitle':
    'Every link below opens the real running TikaTrack module. Use local profiles or clearly labelled DEMO DATA where shown.',
  'showcase.demo.badge': 'DEMO DATA / LIVE APP',
  'showcase.demo.card1Title': 'Parent dashboard',
  'showcase.demo.card1Body': 'Six large touch-friendly actions, connectivity status, and optional voice summary.',
  'showcase.demo.card2Title': 'Child schedule',
  'showcase.demo.card2Body': 'Interactive DOB milestone preview and full birth-to-65+ Bangladesh EPI schedule.',
  'showcase.demo.card3Title': 'Missed-dose follow-up & CHW',
  'showcase.demo.card3Body': 'Household enrolment, overdue queues, contact attempts, and offline sync queue.',
  'showcase.demo.card4Title': 'Vaccination centres',
  'showcase.demo.card4Body': 'Searchable directory of government, private, NGO, and hospital centres across 64 districts.',
  'showcase.demo.card5Title': 'Digital passport',
  'showcase.demo.card5Body': 'Offline-verifiable signed QR certificate with optional biometric/PIN lock.',
  'showcase.demo.card6Title': 'Impact analytics',
  'showcase.demo.card6Body': 'Zero-PII event ledger, separated evidence tiers, geographic equity, and exports.',
  'showcase.demo.card7Title': 'Partner dashboard',
  'showcase.demo.card7Body': 'Clinic/NGO workflows, staff role controls, and editable B2B2C pricing scenarios.',
  'showcase.demo.card8Title': 'Evidence governance',
  'showcase.demo.card8Body': 'Structured claim registry, source audit statuses, and pending clinical review items.',

  // Differentiation
  'showcase.diff.eyebrow': '04 · Product Differentiation',
  'showcase.diff.title': 'Designed for real connectivity and trust constraints',
  'showcase.diff.note':
    'Independent companion platform: TikaTrack does NOT claim any official partnership, endorsement, or data integration with DGHS or Bangladesh’s government EPI registry.',
  'showcase.diff.colArea': 'Capability',
  'showcase.diff.colPaper': 'Paper card alone',
  'showcase.diff.colStandard': 'Generic cloud app',
  'showcase.diff.colTika': 'TikaTrack',
  'showcase.diff.r1Area': 'Offline-first access',
  'showcase.diff.r1Paper': 'Always readable, easily lost',
  'showcase.diff.r1Standard': 'Requires constant internet',
  'showcase.diff.r1Tika': 'Cached PWA + local vault + sync queue',
  'showcase.diff.r2Area': 'Family accessibility',
  'showcase.diff.r2Paper': 'Static text only',
  'showcase.diff.r2Standard': 'Often English-heavy forms',
  'showcase.diff.r2Tika': 'Bilingual EN/BN, large buttons, printable card, voice summary',
  'showcase.diff.r3Area': 'Community follow-up',
  'showcase.diff.r3Paper': 'No overdue reminders',
  'showcase.diff.r3Standard': 'No CHW household workflow',
  'showcase.diff.r3Tika': 'Consent-first /outreach queue & contact history',
  'showcase.diff.r4Area': 'Evidence governance',
  'showcase.diff.r4Paper': 'No source links',
  'showcase.diff.r4Standard': 'Unverified advice risk',
  'showcase.diff.r4Tika': 'Claim-level status tags + pending review flags',
  'showcase.diff.r5Area': 'Measurable outcomes',
  'showcase.diff.r5Paper': 'Manual tallies',
  'showcase.diff.r5Standard': 'Blended vanity counts',
  'showcase.diff.r5Tika': 'Zero-PII ledger, 4 verification tiers, k < 5 suppression',

  // SDG 3 Alignment
  'showcase.sdg.eyebrow': '05 · UN SDG 3 Alignment',
  'showcase.sdg.title': 'Separating outputs, outcomes, and intended impact',
  'showcase.sdg.subtitle':
    'TikaTrack does not claim reduced mortality or disease prevalence today. Impact is tracked across three honest causal tiers.',
  'showcase.sdg.outputsTitle': 'Direct outputs (measurable in software)',
  'showcase.sdg.outputsBody':
    'Households enrolled with consent, schedules generated, reminder tasks queued, follow-up contact attempts logged, and doses recorded with verification tiers.',
  'showcase.sdg.outcomesTitle': 'Intermediate outcomes (require field pilot)',
  'showcase.sdg.outcomesBody':
    'Timely follow-up contact reach rate, overdue-to-completed dose conversion verified on physical cards, and reduced caregiver scheduling confusion.',
  'showcase.sdg.impactTitle': 'Long-term intended impact (future multi-year study)',
  'showcase.sdg.impactBody':
    'Improved routine immunization continuity and narrowed urban-slum/rural completion gaps aligned with SDG 3 (Good Health and Well-being). Not yet achieved or claimed.',

  // Business Model
  'showcase.biz.eyebrow': '06 · B2B2C Social Enterprise Model',
  'showcase.biz.title': 'Free for families, sustainable through institutional partners',
  'showcase.biz.disclaimer':
    'All pricing, unit costs, and adoption rates are UNVALIDATED planning assumptions. Zero paying customers exist today.',
  'showcase.biz.t1Title': 'Families & caregivers',
  'showcase.biz.t1Status': 'FREE FOREVER (CORE)',
  'showcase.biz.t1Body':
    'Offline tracking, EN/BN schedules, centre directory, printable cards, and QR passport remain free with no mandatory account.',
  'showcase.biz.t2Title': 'Pediatric clinics & hospitals',
  'showcase.biz.t2Status': 'UNVALIDATED SAAS',
  'showcase.biz.t2Body':
    'Proposed subscription for clinic dashboards, signed passport issuance, missed-dose follow-up lists, and staff access controls.',
  'showcase.biz.t3Title': 'NGOs & outreach networks',
  'showcase.biz.t3Status': 'UNVALIDATED CONTRACT',
  'showcase.biz.t3Body':
    'Proposed per-catchment or per-worker workspace for community follow-up coordination, zero-PII reporting, and privacy-safe exports.',
  'showcase.biz.t4Title': 'Sponsored community programmes',
  'showcase.biz.t4Status': 'PROPOSED GRANT / CSR',
  'showcase.biz.t4Body':
    'Proposed funding to subsidize SMS/voice reminder costs and hardware support in hard-to-reach urban slum or rural catchments.',
  'showcase.biz.calcCta': 'Adjust pricing assumptions in Partner Portal',

  // Honest Traction
  'showcase.traction.eyebrow': '07 · Honest Traction & Readiness',
  'showcase.traction.title': 'What exists today versus what still requires validation',
  'showcase.traction.colCategory': 'Dimension',
  'showcase.traction.colStatus': 'Status',
  'showcase.traction.colDetail': 'Current verified evidence',
  'showcase.traction.r1Cat': 'Product features implemented',
  'showcase.traction.r1Status': 'DEMONSTRATED',
  'showcase.traction.r1Detail': 'All-ages schedule, family tracker, 175-centre directory, QR passport, TikaBot, /outreach, /impact, /partner, /evidence, /cold-chain.',
  'showcase.traction.r2Cat': 'Automated tests & type safety',
  'showcase.traction.r2Status': 'VERIFIED',
  'showcase.traction.r2Detail': 'Vitest suite, TypeScript strict check, ESLint rules, and Vite production build run cleanly (see docs/HULT-PRIZE-READINESS-REPORT.md for exact counts).',
  'showcase.traction.r3Cat': 'Field interviews completed',
  'showcase.traction.r3Status': 'NOT STARTED (0)',
  'showcase.traction.r3Detail': 'Interview guides ready in docs/pilot/INTERVIEW-GUIDES.md; 0 caregiver, CHW, or clinic interviews conducted yet.',
  'showcase.traction.r4Cat': 'Pilot activities completed',
  'showcase.traction.r4Status': 'PROPOSED (0)',
  'showcase.traction.r4Detail': '8–12 week pilot protocol and EN/BN consent forms prepared in docs/pilot/; field deployment has not started.',
  'showcase.traction.r5Cat': 'Confirmed institutional partnerships',
  'showcase.traction.r5Status': 'NONE (0)',
  'showcase.traction.r5Detail': '0 signed MOUs, 0 paying clinics, 0 NGO contracts, and 0 government integrations.',
  'showcase.traction.r6Cat': 'Clinical sign-off & SMS delivery',
  'showcase.traction.r6Status': 'IN PROGRESS',
  'showcase.traction.r6Detail': 'Some evidence claims remain pending qualified clinician review; live cloud multi-user DB and SMS/voice gateways are unconfigured.',

  // Roadmap
  'showcase.roadmap.eyebrow': '08 · Execution Roadmap',
  'showcase.roadmap.title': 'From prototype to validated catchment pilot',
  'showcase.roadmap.s1': 'Product readiness',
  'showcase.roadmap.s1Body': 'Close pending clinical reviews, configure production multi-tenant cloud auth/DB, and add live SMS gateway only after consent testing.',
  'showcase.roadmap.s2': 'Discovery & validation',
  'showcase.roadmap.s2Body': 'Conduct structured interviews with caregivers, CHWs, and clinics using docs/pilot/INTERVIEW-GUIDES.md to test usability and willingness to pay.',
  'showcase.roadmap.s3': '8–12 week catchment pilot',
  'showcase.roadmap.s3Body': 'Run a single consented Bangladesh catchment pilot tracking verified follow-up completion against baseline without claiming causality.',
  'showcase.roadmap.s4': 'Partner onboarding',
  'showcase.roadmap.s4Body': 'Onboard initial pediatric clinics and NGO teams based on real pilot retention, workflow time saved, and validated pricing.',
  'showcase.roadmap.s5': 'Geographic expansion',
  'showcase.roadmap.s5Body': 'Expand to additional underserved urban-slum and rural catchments once safety, data governance, and unit economics are verified.',

  'showcase.footer.readinessNote':
    'Full independent audit, limitations, and claim-by-claim statuses are documented in docs/HULT-PRIZE-READINESS-REPORT.md.',
};
