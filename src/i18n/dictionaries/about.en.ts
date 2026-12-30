/* ---------------------------------------------------------------------------
 * English strings.
 *
 * Kept in sync with the other language file: `npm run test` fails when a key
 * exists in one language but not the other.
 * ------------------------------------------------------------------------- */
import type { TranslationDictionary } from '../types';

export const en: TranslationDictionary = {
  'about.title': 'About TikaTrack',
  'about.subtitle': 'What TikaTrack is, what it is not, and where the data comes from.',
  'about.mission.title': 'Why it exists',
  'about.mission.body':
    'Vaccination guidance in Bangladesh is published across PDFs, circulars and hotline scripts, in two languages, and it changes. TikaTrack pulls the parts families actually need into one offline-first place.',
  'about.whatItIs.title': 'What TikaTrack does',
  'about.whatItIs.body':
    'It stores your family’s vaccination records in this browser, calculates what is due from the national schedule, helps you find a centre, and puts the remaining doses into your phone’s calendar. Everything runs locally.',
  'about.whatItIsNot.title': 'What TikaTrack is not',
  'about.whatItIsNot.body':
    'It is not a government service, not a medical authority and not a substitute for a health worker. It cannot book appointments or issue official certificates.',
  'about.sources.title': 'Where the data comes from',
  'about.sources.body':
    'Every vaccine and centre entry carries the source it was checked against — DGHS and the EPI programme, WHO and UNICEF country documents, and published manufacturer guidance.',
  'about.tech.title': 'How it is built',
  'about.tech.body':
    'React 19, TypeScript and Tailwind CSS v4, bundled with Vite 8 and backed by Express 4. Profiles stay in your browser by default; optional Firebase or PostgreSQL sync and vendor-neutral SMTP/Resend email reminders activate only when configured (no Gmail OAuth). Digital QR passports are generated on-device with optional WebAuthn or 6-digit PIN protection.',
  'about.disclaimer.title': 'Medical disclaimer',
  'about.disclaimer.body':
    'Information here is summarised from published guidance and may lag behind the latest circular. Always confirm with a registered health worker or by calling 16263.',
  'about.links.title': 'Official resources',
  'about.hotline': 'National health hotline',
  'about.version': 'Version',
  'about.license': 'Released under the MIT licence',
  'about.evidence.title': 'Evidence governance & open conflicts',
  'about.evidence.body':
    'Every clinical claim traces to a registered source. When primary national documentation is incomplete or ambiguous, TikaTrack logs the conflict openly instead of guessing.',
  'about.evidence.versionLabel': 'Knowledge base',
  'about.evidence.sourcesLabel': 'Registered sources',
  'about.evidence.resolvedLabel': 'Resolved with source',
  'about.evidence.openLabel': 'Open conflicts',
  'about.evidence.reviewedOn': 'Last reviewed: {0}',
  'about.evidence.openHeading': 'Currently open for verification',
  'about.resources.title': 'Project documentation & demo',
  'about.resources.subtitle':
    'Share TikaTrack with friends, teachers, or reviewers — downloadable reports generated directly from the live codebase.',
  'about.resources.pdfTitle': 'Full Project Analysis (PDF)',
  'about.resources.pdfMeta': '12 pages · Architecture, data, API & roadmap',
  'about.resources.docxTitle': 'Complete Overview (Word)',
  'about.resources.docxMeta': 'Editable .docx summary for review & feedback',
  'about.resources.videoTitle': 'Demo Walkthrough (MP4)',
  'about.resources.videoMeta': '2-minute narrated project showcase video',
  'about.resources.openAction': 'Open',
};
