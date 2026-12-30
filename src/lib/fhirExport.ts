/* ---------------------------------------------------------------------------
 * Digital Public Good Interoperability Exporter:
 *   1. HL7 FHIR R4 Collection Bundle (`Patient` + `Immunization` resources)
 *   2. DHIS2-Ready Aggregate Monthly CSV (zero-PII, k < 5 suppression)
 *
 * Clearly labelled as a DRAFT interoperability export — NOT certified by
 * DGHS/MOHFW Bangladesh or official WHO DDCC signing infrastructure.
 * ------------------------------------------------------------------------- */
import { allVaccines } from '../data/vaccines';
import type { Profile } from '../types';
import { todayISO } from './format';
import { MIN_K_ANONYMITY_COHORT } from './impactMetrics';
import type { ImpactActivityEvent } from './impactIntelligence';
import { sha256Hex } from './sha256';

/** Approximate CVX code references for draft HL7 FHIR R4 interoperability mapping. */
const DRAFT_CVX_CODES: Record<string, { code: string; display: string }> = {
  bcg: { code: '19', display: 'BCG' },
  penta: { code: '198', display: 'DTP-HepB-Hib (Pentavalent)' },
  opv: { code: '02', display: 'OPV' },
  ipv: { code: '10', display: 'IPV' },
  pcv: { code: '133', display: 'PCV13' },
  mr: { code: '04', display: 'Measles-Rubella' },
  hpv: { code: '165', display: 'HPV9 / HPV' },
  tcv: { code: '190', display: 'Typhoid Conjugate Vaccine' },
  tt: { code: '113', display: 'Td / TT' },
  hepb: { code: '08', display: 'HepB' },
  rotavirus: { code: '119', display: 'Rotavirus' },
};

const VACCINE_BY_ID = new Map(allVaccines.map((v) => [v.id, v]));

export interface FhirR4Resource {
  resourceType: string;
  id: string;
  [key: string]: unknown;
}

export interface FhirR4Bundle {
  resourceType: 'Bundle';
  id: string;
  type: 'collection';
  timestamp: string;
  meta: {
    profile: string[];
    tag: Array<{ system: string; code: string; display: string }>;
  };
  total: number;
  entry: Array<{ fullUrl: string; resource: FhirR4Resource }>;
}

/**
 * Generates an HL7 FHIR R4 Bundle from local family profiles.
 * Pseudonymizes patient IDs and names by default so exports can be shared
 * safely with evaluators, researchers, or interoperability test sandboxes.
 */
export function buildFhirR4ImmunizationBundle(
  profiles: Profile[],
  options: { pseudonymize?: boolean } = {},
): FhirR4Bundle {
  const pseudonymize = options.pseudonymize !== false;
  const entries: Array<{ fullUrl: string; resource: FhirR4Resource }> = [];

  for (const profile of profiles) {
    const patientId = pseudonymize
      ? `pat-${sha256Hex(profile.id).slice(0, 12)}`
      : profile.id;

    const patient: FhirR4Resource = {
      resourceType: 'Patient',
      id: patientId,
      meta: {
        tag: [
          {
            system: 'https://tikatrack.local/tags',
            code: pseudonymize ? 'pseudonymized' : 'local-export',
            display: pseudonymize ? 'Pseudonymized Export' : 'Named Local Export',
          },
        ],
      },
      name: pseudonymize
        ? [{ text: `Subject-${patientId.slice(-6).toUpperCase()}` }]
        : [{ text: profile.name }],
      birthDate: pseudonymize ? `${profile.dateOfBirth.slice(0, 7)}` : profile.dateOfBirth,
      ...(profile.gender && profile.gender !== 'other' ? { gender: profile.gender } : {}),
    };

    entries.push({ fullUrl: `urn:uuid:${patientId}`, resource: patient });

    for (const ev of profile.events ?? []) {
      const vac = VACCINE_BY_ID.get(ev.vaccineId);
      const cvx = DRAFT_CVX_CODES[ev.vaccineId];
      const coding: Array<{ system: string; code: string; display: string }> = [
        {
          system: 'https://tikatrack.local/vaccines',
          code: ev.vaccineId,
          display: vac?.name.en ?? ev.vaccineId,
        },
      ];
      if (cvx) {
        coding.push({
          system: 'http://hl7.org/fhir/sid/cvx',
          code: cvx.code,
          display: cvx.display,
        });
      }

      const immId = pseudonymize ? `imm-${sha256Hex(ev.id).slice(0, 12)}` : ev.id;
      const immunization: FhirR4Resource = {
        resourceType: 'Immunization',
        id: immId,
        status: 'completed',
        vaccineCode: {
          coding,
          text: vac?.name.en ?? ev.vaccineId,
        },
        patient: { reference: `Patient/${patientId}` },
        occurrenceDateTime: ev.date,
        primarySource: ev.provenance === 'verified',
        ...(ev.batch ? { lotNumber: ev.batch } : {}),
        ...(ev.centre ? { location: { display: ev.centre } } : {}),
        ...(ev.doseNumber !== null && ev.doseNumber !== undefined
          ? {
              protocolApplied: [
                {
                  series: ev.scheduleVersion,
                  doseNumberPositiveInt: ev.doseNumber,
                },
              ],
            }
          : {}),
        note: [
          {
            text: `Provenance: ${ev.provenance}${ev.needsReview ? ' (flagged for card verification)' : ''}. Draft interoperability export — verify against physical EPI card.`,
          },
        ],
      };

      entries.push({ fullUrl: `urn:uuid:${immId}`, resource: immunization });
    }
  }

  return {
    resourceType: 'Bundle',
    id: `tikatrack-fhir-${todayISO()}-${sha256Hex(JSON.stringify(entries.length)).slice(0, 8)}`,
    type: 'collection',
    timestamp: new Date().toISOString(),
    meta: {
      profile: ['http://hl7.org/fhir/StructureDefinition/Bundle'],
      tag: [
        {
          system: 'https://tikatrack.local/governance',
          code: 'draft-not-certified',
          display: 'Draft interoperability export — not DGHS/WHO certified',
        },
      ],
    },
    total: entries.length,
    entry: entries,
  };
}

/**
 * Generates DHIS2-friendly monthly aggregate CSV rows (zero PII).
 * Suppresses any org-unit count strictly below `MIN_K_ANONYMITY_COHORT` (k = 5).
 */
export function buildDhis2AggregateCsvRows(
  events: readonly ImpactActivityEvent[],
  options: { includeDemo?: boolean; period?: string } = {},
): Array<Record<string, string | number>> {
  const period = options.period || todayISO().slice(0, 7).replace('-', ''); // YYYYMM
  const scoped = options.includeDemo ? events : events.filter((e) => !e.isDemo);

  const byDistrict = new Map<
    string,
    {
      children: Set<string>;
      reminders: number;
      contacts: number;
      reached: number;
      verifiedPartner: number;
      verifiedCard: number;
      verifiedWorker: number;
      reportedCaregiver: number;
    }
  >();

  for (const ev of scoped) {
    const orgUnit = ev.location.district || 'Unspecified';
    let row = byDistrict.get(orgUnit);
    if (!row) {
      row = {
        children: new Set(),
        reminders: 0,
        contacts: 0,
        reached: 0,
        verifiedPartner: 0,
        verifiedCard: 0,
        verifiedWorker: 0,
        reportedCaregiver: 0,
      };
      byDistrict.set(orgUnit, row);
    }

    if (ev.eventType === 'child_enrolled') row.children.add(ev.relatedRecordId);
    if (ev.eventType === 'reminder_dispatched') row.reminders += 1;
    if (ev.eventType === 'worker_contact_attempted') row.contacts += 1;
    if (ev.eventType === 'caregiver_reached') row.reached += 1;
    if (ev.verificationLevel === 'partner_confirmed') row.verifiedPartner += 1;
    if (ev.verificationLevel === 'card_reviewed') row.verifiedCard += 1;
    if (ev.verificationLevel === 'worker_recorded') row.verifiedWorker += 1;
    if (ev.verificationLevel === 'caregiver_reported') row.reportedCaregiver += 1;
  }

  const rows: Array<Record<string, string | number>> = [];
  for (const [orgUnit, counts] of [...byDistrict.entries()].sort((a, b) =>
    a[0].localeCompare(b[0]),
  )) {
    const suppressed = counts.children.size > 0 && counts.children.size < MIN_K_ANONYMITY_COHORT;
    const mask = (v: number): string | number => (suppressed ? '<5 (suppressed)' : v);

    rows.push({
      dataElementSet: 'TIKATRACK_CONTINUITY_DRAFT',
      period,
      orgUnit,
      environment: options.includeDemo ? 'SYNTHETIC_DEMO' : 'LOCAL_NON_DEMO',
      childrenEnrolled: mask(counts.children.size),
      remindersDispatched: mask(counts.reminders),
      workerContactAttempts: mask(counts.contacts),
      caregiversReached: mask(counts.reached),
      dosesPartnerConfirmed: mask(counts.verifiedPartner),
      dosesCardReviewed: mask(counts.verifiedCard),
      dosesWorkerRecorded: mask(counts.verifiedWorker),
      dosesCaregiverReported: mask(counts.reportedCaregiver),
      suppressionApplied: suppressed ? 'YES' : 'NO',
    });
  }

  return rows;
}
