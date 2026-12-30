<div align="center">
  <img src="public/icons/tikatrack-logo.png" alt="TikaTrack Logo" width="128" height="128" />
  <h1>TikaTrack</h1>
  <p>
    <strong>Bilingual (English &amp; বাংলা) immunization companion for Bangladesh's national EPI schedule and lifelong family vaccination tracking.</strong>
  </p>
</div>

---

## Core Capabilities

- **Family Hub Dashboard & Vaccine Countdown**: Live countdown (days, hours, minutes, seconds) to the primary profile's next scheduled EPI dose (`09:00 AM` outreach session window, due-today, catch-up, and series-complete modes), clinic visit bundling, and interactive Recharts family vaccination progress over time.
- **Lifespan Immunization Schedule & Dose Ledger**: Tracks individual dose administrations (`VaccinationEvent` ledger) across birth, childhood EPI milestones, school-age boosters, adult/maternal immunization, and older-adult vaccines, with subtle Vibration API haptic confirmation when updating doses.
- **WHO Child & Adolescent Growth Tracker**: Interactive Recharts percentiles plotted against WHO 0–60 month weight/height standards and WHO Reference 2007 BMI-for-age (5–19 years), overlaid with vaccination milestone markers.
- **Offline-First PWA & Local Notifications**:
  - Service Worker (`sw.template.js`) precaching the app shell, national EPI schedule (`epi-schedule.json`), and user profile snapshots (`tikatrack-data-v1`) so the dashboard and tracker continue functioning offline.
  - On-device Notification API scheduler with quiet-hours deferral for upcoming vaccination doses without requiring active internet access, plus optional server-dispatched VAPID Web Push alerts (`/api/push/*`).
- **TikaBot & Offline Retrieval Assistant**:
  - Offline bilingual BM25 retrieval over verified Bangladesh EPI and clinical vaccine records (`src/lib/ragEngine.ts`) with emergency symptom triage.
  - Browser `SpeechRecognition` voice input in TikaBot and Quick Search (`⌘K`), contextual quick-reply chips, and optional server-proxied Gemini streaming, TTS, and Live Voice Q&A via `/api/ai/*` and WebSocket `/api/live`.
- **Protected Digital Vaccination Passport**:
  - QR certificates with per-device HMAC (`TIKAPASS2`) and cross-device verifiable ECDSA P-256 signatures (`TIKAPASS3`), protected by WebAuthn passkeys or a 6-digit PIN vault lock, with printable/PNG/SVG certificate export and Unicode Bangla rendering.
- **3D Cold-Chain Explorer, Outreach, Partners & Vaccination Centres**:
  - Interactive React-Three-Fiber WHO PQS cold-chain storage & EPI vaccine lab standards visualization (`/cold-chain`), travel/clinical readiness scenarios (`/readiness`), vaccine comparison (`/compare`), Bangladesh vaccination centre locator (`/centres` with honest provenance badges and Google Maps Platform integration), offline-first community health worker missed-dose recovery queue (`/outreach`), privacy-safe impact measurement (`/impact`), and clinic/NGO partner workflows with ECDSA P-256 dose attestations (`/partner`).
- **Curated Themes & Accessibility**:
  - Warm wooden Day Mode default paired with Bamboo, Botanical, Terracotta, Coastal, and Indigo palettes, Dark Mode, and pre-paint theme/language initialization with adjustable text sizes.
- **Flexible Storage & Sync**:
  - **Local-first by default**: Zero-configuration browser `localStorage` persistence with PBKDF2-SHA256 local accounts.
  - **Firebase Auth & Firestore**: Cross-device family sync protected by Firestore security rules and tombstone-aware merges.
  - **Cloud SQL (PostgreSQL + Drizzle ORM)** & **Optional Supabase**: Server-side relational storage (`src/db/`) and Web Push subscription persistence.

## Requirements

- **Node.js `>= 22`** (required for native TypeScript execution with `node server.ts`)
- **npm** (or **Bun** — `bun.lock` is included)

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000` in your browser.

For optional integrations (Firebase overrides, Cloud SQL PostgreSQL, `GEMINI_API_KEY`, Google Maps API key, or persistent VAPID keys), copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start Express + Vite dev server on port `3000` |
| `npm run build` | Build production SPA bundle (`dist/`), `sw.js`, `manifest.webmanifest`, and `404.html` |
| `npm start` | Serve production `dist/` and `/api/*` endpoints via `node server.ts` |
| `npm run preview` | Preview built static bundle with Vite on port `4173` |
| `npm run lint` | Run TypeScript typechecking (`tsc --noEmit`) |
| `npm run eslint` | Run ESLint across source, tests, and config files |
| `npm run test` | Run Vitest in interactive watch mode |
| `npm run test:run` | Run the full Vitest suite once |
| `npm run evidence:report` | Regenerate `docs/EVIDENCE-REVIEW.md` from verified vaccine records |

## Project Structure

```text
├── .github/workflows/   # GitHub Actions CI & GitHub Pages deployment
├── docs/                # Architecture, deployment, localisation, evidence & changelog
├── public/icons/        # App icons, favicon, and main TikaTrack logo
├── scripts/             # Evidence report generator and icon/i18n utilities
├── src/
│   ├── components/      # Dashboard, countdown, charts, cold-chain 3D scene & UI controls
│   ├── contexts/        # Auth, Profiles, I18n, Theme, and Toast providers
│   ├── data/            # Bangladesh EPI schedule, centres & clinical evidence registry
│   ├── db/              # Drizzle ORM PostgreSQL schema & family repository
│   ├── i18n/            # 29 English & Bangla dictionary pairs
│   ├── lib/             # Scheduler, countdown, offline cache, outreach queue, QR & issuer crypto
│   ├── pages/           # Route views (Home, Tracker, Schedule, Outreach, Impact, Partner, Passport, Centres, TikaBot, etc.)
│   └── tests/           # Vitest unit, component, i18n parity, and integration tests
├── server.ts            # Express API server, WebSocket live voice, Web Push & static host
├── sw.template.js       # Service Worker template (app shell + offline EPI/profile cache)
└── manifest.template.json
```

## GitHub CI & Deployment

Pushing to `main` runs two workflows automatically:

- **CI (`.github/workflows/ci.yml`)**: Installs dependencies, runs TypeScript typecheck (`npm run lint`), ESLint (`npm run eslint`), Firestore security rules linting, full Vitest test suites in both `UTC` and `Asia/Dhaka` timezones, and a production `vite build`.
- **GitHub Pages (`.github/workflows/deploy.yml`)**: Builds `dist/` with the repository `VITE_BASE` path (using optional `VITE_FIREBASE_*` repository variables/secrets when set) and deploys the static PWA bundle to GitHub Pages.

For full-stack hosting with `/api/*`, WebSocket Live Voice, and Web Push support, deploy on Node 22+:

```bash
npm install
npm run build
NODE_ENV=production npm start
```

## Documentation

- [Hult Prize Readiness Report](docs/HULT-PRIZE-READINESS-REPORT.md)
- [Field Pilot & Validation Toolkit](docs/pilot/README.md)
- [Architecture & Data Invariants](docs/ARCHITECTURE.md)
- [Deployment & Environment Guide](docs/DEPLOYMENT.md)
- [Evidence Review](docs/EVIDENCE-REVIEW.md)
- [Localisation Guide](docs/LOCALISATION.md)
- [Data Changelog](docs/DATA-CHANGELOG.md)
- [Changelog](docs/CHANGELOG.md)

## Medical Disclaimer

TikaTrack is an informational and personal record-keeping tool and does not replace clinical advice, diagnosis, or official Directorate General of Health Services (DGHS) EPI cards. Always verify immunization decisions with a qualified healthcare professional.

## License

MIT — see [LICENSE](LICENSE).
