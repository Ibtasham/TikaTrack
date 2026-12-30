/* ---------------------------------------------------------------------------
 * English strings for the Hult Prize Social Impact & Pitch Hub (/impact).
 * Kept strictly in sync with impact.bn.ts.
 * ------------------------------------------------------------------------- */
import type { TranslationDictionary } from '../types';

export const en: TranslationDictionary = {
  'impact.eyebrow': 'UN SDG 3 · Good Health & Well-Being · Hult Prize Edition',
  'impact.title': 'Every missed vaccine starts with a lost record. We fix the record.',
  'impact.subtitle':
    'TikaTrack turns fragile paper EPI cards into offline-first, bilingual digital immunization vaults — free for families forever, built to scale across Bangladesh and South Asia.',
  'impact.hero.primaryCta': 'Try the Judge Demo Tour',
  'impact.hero.secondaryCta': 'Download 12-Page Analysis PDF',

  'impact.stats.vaccines': 'Vaccines documented',
  'impact.stats.centres': 'Verified centres',
  'impact.stats.districts': 'Districts covered',
  'impact.stats.sources': 'Registered sources',

  'impact.problem.eyebrow': 'The challenge & our answer',
  'impact.problem.title': 'Why immunization gaps persist even when vaccines are free',
  'impact.problem.colProblem': 'Current reality',
  'impact.problem.colSolution': 'TikaTrack approach',
  'impact.problem.p1': 'Paper EPI cards are easily lost, damaged by monsoon humidity, or left behind during travel.',
  'impact.problem.s1': 'Offline-first digital profiles with printable & scannable QR passports stored safely on-device.',
  'impact.problem.p2': 'Guidance is fragmented across English PDFs, Bangla circulars, and word of mouth.',
  'impact.problem.s2': '100% bilingual (English / Bangla) schedule linked to 54 primary WHO, UNICEF, Gavi & DGHS sources.',
  'impact.problem.p3': 'Parents panic over mild post-vaccine fever or miss catch-up doses after moving districts.',
  'impact.problem.s3': 'Built-in offline AEFI symptom triage, exact calendar-month reminders, and 175 verified centres.',

  'impact.calc.eyebrow': 'Scale simulator',
  'impact.calc.title': 'Social impact projection calculator',
  'impact.calc.subtitle':
    'Adjust rollout assumptions to estimate how TikaTrack reduces lost-record friction across partner clinics and communities.',
  'impact.calc.disclaimer':
    'Illustrative planning projections based on user-adjusted assumptions — not claimed real-world traction.',
  'impact.calc.clinicsLabel': 'Partner clinics & outreach centres',
  'impact.calc.familiesLabel': 'Active families per clinic',
  'impact.calc.lossRateLabel': 'Paper-card loss / missed-reminder rate',
  'impact.calc.outFamilies': 'Families reached',
  'impact.calc.outDoses': 'Doses safeguarded / yr',
  'impact.calc.outMissed': 'At-risk doses reminded',
  'impact.calc.outHours': 'Caregiver hours saved / yr',
  'impact.calc.chartTitle': '3-year projected rollout reach (families)',
  'impact.calc.year1': 'Year 1 · Pilot',
  'impact.calc.year2': 'Year 2 · Regional',
  'impact.calc.year3': 'Year 3 · National',
  'impact.calc.formulaNote':
    'Model assumptions: 4 core scheduled dose reminders/family/year, 1.5 caregiver hours saved per avoided lost-card clinic trip.',

  'impact.model.eyebrow': 'Sustainability',
  'impact.model.title': 'A social-enterprise model that keeps families free forever',
  'impact.model.subtitle':
    'No ads, no selling family health data. Revenue comes from institutions that save time and risk with structured readiness tools.',
  'impact.model.p1Title': 'Free Forever for Families',
  'impact.model.p1Tag': 'Core access · $0',
  'impact.model.p1Body':
    'Full tracking, official schedule, offline AEFI checker, centres directory, and QR passport remain free for every household.',
  'impact.model.p2Title': 'Clinic & NGO Partner Packs',
  'impact.model.p2Tag': 'B2B / NGO SaaS',
  'impact.model.p2Body':
    'Optional bilingual SMTP/SMS reminder packs, intake exports, and staff dashboards for community clinics and maternal NGOs.',
  'impact.model.p3Title': 'Hajj, Travel & Campus Suites',
  'impact.model.p3Tag': 'High-intent segment',
  'impact.model.p3Body':
    'Verified travel, pilgrimage, and study-abroad readiness checklists bundled for travel agencies and university health offices.',
  'impact.model.p4Title': 'CSR & Research Sponsorships',
  'impact.model.p4Tag': 'Institutional',
  'impact.model.p4Body':
    'Opt-in, anonymized regional readiness insights and open evidence-audit support funded by public-health foundations and CSR teams.',

  'impact.roadmap.eyebrow': 'Execution plan',
  'impact.roadmap.title': 'Three-phase scaling roadmap',
  'impact.roadmap.phase1Tag': 'Months 1–6',
  'impact.roadmap.phase1Title': 'Pilot in Dhaka & Sylhet clinics',
  'impact.roadmap.phase1Body':
    'Validate caregiver usability with community health workers, measure retention, and close open clinical conflict notes (C-005 / C-006) with DGHS circulars.',
  'impact.roadmap.phase2Tag': 'Months 7–18',
  'impact.roadmap.phase2Title': '8-division reach & SMS/WhatsApp',
  'impact.roadmap.phase2Body':
    'Launch Bangla-first SMS and WhatsApp reminders for feature-phone households alongside SMTP/Resend email digests and partner clinic onboarding.',
  'impact.roadmap.phase3Tag': 'Months 19–36',
  'impact.roadmap.phase3Title': 'Open South Asia template',
  'impact.roadmap.phase3Body':
    'Package TikaTrack’s evidence-bridge schema as an open, localizable immunization blueprint adaptable to neighbouring countries.',

  'impact.tour.eyebrow': 'For Hult Prize judges',
  'impact.tour.title': 'Interactive 5-step walkthrough',
  'impact.tour.subtitle':
    'Inspect the live working product — check off each screen as you explore.',
  'impact.tour.progress': '{0} of {1} explored',
  'impact.tour.reset': 'Reset checklist',
  'impact.tour.openBtn': 'Open',
  'impact.tour.step1Title': 'Instant DOB EPI Preview',
  'impact.tour.step1Body': 'Test age-milestone calculation on the homepage with zero signup barrier.',
  'impact.tour.step2Title': 'Family Tracker & AEFI Checker',
  'impact.tour.step2Body': 'Load the 1-click Sample Bangladesh Family, track doses, and run offline AEFI triage.',
  'impact.tour.step3Title': '3D Cold-Chain Carrier Lab',
  'impact.tour.step3Body': 'Interact with the +2°C to +8°C Three.js vaccine carrier & VVM temperature simulation.',
  'impact.tour.step4Title': 'Digital QR Passport Vault',
  'impact.tour.step4Body': 'Generate printable QR records protected by WebAuthn passkeys or a 6-digit PIN.',
  'impact.tour.step5Title': '175 Verified Centres Directory',
  'impact.tour.step5Body': 'Filter government, private, NGO, and hospital clinics across all 64 districts.',

  'impact.downloads.eyebrow': 'Submission pack',
  'impact.downloads.title': 'Complete pitch dossier & media',
  'impact.downloads.pdfTitle': 'Full Project Analysis (PDF)',
  'impact.downloads.pdfMeta': '12-page technical, clinical & security dossier',
  'impact.downloads.docxTitle': 'Complete Overview (Word)',
  'impact.downloads.docxMeta': 'Editable summary for mentors & judges',
  'impact.downloads.videoTitle': 'Demo Walkthrough Video (MP4)',
  'impact.downloads.videoMeta': '2-minute narrated showcase video',

  'home.impact.eyebrow': 'Hult Prize · UN SDG 3',
  'home.impact.title': 'Built for measurable public-health impact',
  'home.impact.body':
    'Explore our Hult Prize Impact Hub — featuring an interactive reach simulator, sustainable social-enterprise model, 3-year roadmap, and a 5-step judge walkthrough.',
  'home.impact.cta': 'Open Impact Hub',
  'home.impact.pdfCta': 'Read analysis PDF',
};
