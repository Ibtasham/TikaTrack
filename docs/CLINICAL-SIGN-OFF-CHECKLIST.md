# Clinical Sign-Off Checklist (Bangladesh EPI & Evidence KB)

**Purpose:** Actionable review packet for a licensed Bangladeshi pediatrician or Expanded Programme on Immunization (EPI) advisor. TikaTrack displays `"Pending clinical review"` states and refuses to invent catch-up intervals until qualified sign-off metadata (`reviewerName`, `credentials`, `reviewedAt`, `referenceCircular`) is recorded.

**Source Snapshot:** `docs/EVIDENCE-REVIEW.md` (Knowledge Base `3.1.0`, Schema `3.0.0`, generated `2026-11-21`).

---

## 1. Open Policy Conflicts Requiring Resolution (2)

- [ ] **C-005 — Catch-up Upper Age Caps & October 2026 EPI Review Output**
  - Confirm maximum age limits per antigen (BCG, Pentavalent, OPV, fIPV, PCV, MR) and minimum intervals for delayed doses.
  - Attach official DGHS / EPI circular URL and publication date.
- [ ] **C-006 — TCV (Typhoid Conjugate Vaccine) 15-Month Routine EPI Circular**
  - Confirm whether TCV has transitioned from campaign to routine nationwide 15-month EPI schedule.
  - Attach official circular reference and effective date.

## 2. Unsupported Monograph Statements (35 findings)

- [ ] Verify efficacy figures, contraindications, common AEFI, and serious AEFI summaries directly against official WHO position papers, vaccine inserts, or DGHS monographs.
- [ ] Flag or remove any statement lacking a direct document-level citation.

## 3. Outdated WHO Position Papers (>5 Years Old) (10 findings)

Review and check for updated WHO position papers or addenda:
- [ ] Pertussis (2015)
- [ ] Diphtheria (2017)
- [ ] Tetanus (2017)
- [ ] Hepatitis B (2017)
- [ ] Cholera (2017)
- [ ] Measles (2017)
- [ ] BCG (2018)
- [ ] PCV (2019)
- [ ] Rubella (2020)
- [ ] Rotavirus (2021)

## 4. Missing Effective Dates & Metadata

- [ ] Populate official national schedule `effectiveDate` for all **10** structured schedule records.
- [ ] Replace **4** generic landing-page URLs with document-level links.
- [ ] Add publication dates for **9** source entries missing dates.
- [ ] Triage **7** registered-but-unused sources (cite or archive).

## 5. AEFI Triage & Referral Governance

- [ ] Review `src/lib/aefiGuide.ts` symptom severity bands and red-flag referral phrasing in both English and বাংলা.
- [ ] Confirm emergency referral hotline guidance (`16263`) and local escalation copy.

## 6. Sign-Off Record

| Reviewer Name | Medical / Public Health Credentials | Scope Reviewed | Date (`YYYY-MM-DD`) | Signature / Ref |
| --- | --- | --- | --- | --- |
| *(pending)* | | | | |
