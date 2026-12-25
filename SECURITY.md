# Security Policy

## Supported Versions

TikaTrack follows semantic versioning on the `main` branch. Security fixes are
applied to the current release line.

| Version | Supported          |
| ------- | ------------------ |
| 12.x    | :white_check_mark: |
| < 12.0  | :x:                |

## Security Architecture Summary

- **Local-First & On-Device Vaults**: Family profiles and vaccination events stay
  in browser storage by default. Local account passwords use salted
  PBKDF2-SHA256 (`100,000` iterations).
- **Digital Passport Vault**: Optional WebAuthn / FIDO2 biometric passkeys and
  salted PBKDF2-SHA256 6-digit PINs protect `/passport` viewing and issuance in
  memory with configurable auto-lock and cooldown rate-limiting.
- **Server-Side Secret Isolation**: Gemini AI (`/api/ai/*`, WS `/api/live`),
  VAPID push keys, and Cloud SQL credentials remain strictly server-side and are
  never exposed to browser bundles.
- **Firestore Security Rules**: `firestore.rules` enforces strict owner UID
  isolation, schema validation, and default-deny on unmatched paths, verified via
  `@firebase/eslint-plugin-security-rules`.

## Reporting a Vulnerability

If you discover a security issue in TikaTrack:

1. **Do not open a public GitHub issue** with exploit details or sensitive tokens.
2. Report privately via the repository's GitHub **Security Advisories**
   ("Report a vulnerability") tab, or contact the project maintainer directly.
3. Include steps to reproduce, affected route or module, and potential impact.
   Reports are acknowledged within 72 hours, and verified fixes are shipped as
   promptly as possible on the `12.x` release line.
