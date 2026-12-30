/**
 * TikaTrack Commercial Partner Ecosystem & Sustainability Engine (C4).
 *
 * Implements:
 *  - Organization-level tenant isolation, staff memberships, roles, invitations,
 *    account suspension, and audit logs.
 *  - Configurable B2B2C pricing & unit-economics scenario calculator (every
 *    value is an editable assumption — never presented as actual revenue).
 *  - Empty-first customer validation / prospect pipeline (zero fabricated
 *    partners, contracts, or sales).
 *  - Privacy-consented demo request validator.
 *
 * Ethics invariants:
 *  - Essential family immunization reminders remain free.
 *  - Personal health information is never monetized or used for advertising.
 */

import { createId } from './id';
import type { PartnerRole } from './issuerSigning';
import { readJSON, STORAGE_PREFIX, writeJSON } from './storage';

// ---------------------------------------------------------------------------
// 1. Organization Management & Tenant Isolation
// ---------------------------------------------------------------------------

export type PartnerOrgType =
  | 'private_clinic'
  | 'vaccination_centre'
  | 'ngo_programme'
  | 'social_enterprise'
  | 'csr_sponsor';

export interface PartnerStaffMember {
  id: string;
  orgId: string;
  name: string;
  email: string;
  role: PartnerRole;
  status: 'active' | 'invited' | 'suspended';
  addedAt: string;
}

export interface PartnerAuditEntry {
  id: string;
  orgId: string;
  actorName: string;
  action: string;
  target: string;
  timestamp: string;
}

export interface PartnerOrganizationRecord {
  id: string;
  name: string;
  orgType: PartnerOrgType;
  serviceLocations: string[];
  members: PartnerStaffMember[];
  auditLog: PartnerAuditEntry[];
  createdAt: string;
}

const PARTNER_ORG_KEY = `${STORAGE_PREFIX}partner-ecosystem.v1`;
const PIPELINE_KEY = `${STORAGE_PREFIX}partner-pipeline.v1`;

export function canAccessOrgRecord(
  actor: { orgId: string; role: PartnerRole; status: PartnerStaffMember['status'] },
  targetOrgId: string,
): boolean {
  if (actor.status !== 'active') return false;
  return actor.orgId === targetOrgId;
}

export function canManageOrgStaff(actor: {
  orgId: string;
  role: PartnerRole;
  status: PartnerStaffMember['status'];
}, targetOrgId: string): boolean {
  return canAccessOrgRecord(actor, targetOrgId) && actor.role === 'org_admin';
}

export function defaultLocalPartnerOrg(): PartnerOrganizationRecord {
  const now = new Date().toISOString();
  return {
    id: 'clinic-local-01',
    name: 'Local Partner Preview Workspace',
    orgType: 'private_clinic',
    serviceLocations: ['Dhaka (Local Preview)'],
    members: [
      {
        id: 'mem-admin-01',
        orgId: 'clinic-local-01',
        name: 'Workspace Admin (Local)',
        email: 'admin@example.local',
        role: 'org_admin',
        status: 'active',
        addedAt: now,
      },
    ],
    auditLog: [
      {
        id: 'aud-init',
        orgId: 'clinic-local-01',
        actorName: 'System',
        action: 'workspace_initialized',
        target: 'clinic-local-01',
        timestamp: now,
      },
    ],
    createdAt: now,
  };
}

export function loadPartnerOrg(): PartnerOrganizationRecord {
  const raw = readJSON<PartnerOrganizationRecord | null>(PARTNER_ORG_KEY, null);
  if (!raw || typeof raw !== 'object' || !Array.isArray(raw.members)) {
    return defaultLocalPartnerOrg();
  }
  return raw;
}

export function savePartnerOrg(org: PartnerOrganizationRecord): boolean {
  return writeJSON(PARTNER_ORG_KEY, org);
}

export function inviteStaffMember(
  org: PartnerOrganizationRecord,
  actor: PartnerStaffMember,
  input: { name: string; email: string; role: PartnerRole },
): { org: PartnerOrganizationRecord; error: string | null } {
  if (!canManageOrgStaff(actor, org.id)) {
    return { org, error: 'Only an active organization admin can invite staff.' };
  }
  const name = input.name.trim();
  const email = input.email.trim().toLowerCase();
  if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { org, error: 'Enter a valid staff name and email address.' };
  }
  if (org.members.some((m) => m.email === email && m.status !== 'suspended')) {
    return { org, error: 'A member with this email is already active or invited.' };
  }
  const now = new Date().toISOString();
  const member: PartnerStaffMember = {
    id: createId('mem'),
    orgId: org.id,
    name: name.slice(0, 80),
    email: email.slice(0, 120),
    role: input.role,
    status: 'invited',
    addedAt: now,
  };
  return {
    error: null,
    org: {
      ...org,
      members: [...org.members, member],
      auditLog: [
        {
          id: createId('aud'),
          orgId: org.id,
          actorName: actor.name,
          action: 'staff_invited',
          target: `${member.email} (${member.role})`,
          timestamp: now,
        },
        ...org.auditLog,
      ].slice(0, 100),
    },
  };
}

export function setStaffStatus(
  org: PartnerOrganizationRecord,
  actor: PartnerStaffMember,
  memberId: string,
  nextStatus: PartnerStaffMember['status'],
): { org: PartnerOrganizationRecord; error: string | null } {
  if (!canManageOrgStaff(actor, org.id)) {
    return { org, error: 'Only an active organization admin can change staff access.' };
  }
  const target = org.members.find((m) => m.id === memberId && m.orgId === org.id);
  if (!target) {
    return { org, error: 'Member not found in this organization.' };
  }
  if (target.id === actor.id && nextStatus === 'suspended') {
    return { org, error: 'Admins cannot suspend their own active session.' };
  }
  const now = new Date().toISOString();
  return {
    error: null,
    org: {
      ...org,
      members: org.members.map((m) => (m.id === memberId ? { ...m, status: nextStatus } : m)),
      auditLog: [
        {
          id: createId('aud'),
          orgId: org.id,
          actorName: actor.name,
          action: nextStatus === 'suspended' ? 'staff_suspended' : 'staff_status_updated',
          target: `${target.email} -> ${nextStatus}`,
          timestamp: now,
        },
        ...org.auditLog,
      ].slice(0, 100),
    },
  };
}

// ---------------------------------------------------------------------------
// 2. Configurable B2B2C Pricing & Unit Economics Calculator (scenarios only)
// ---------------------------------------------------------------------------

export interface PricingAssumptions {
  partnerOrganizations: number;
  participatingCentres: number;
  activeWorkerSeats: number;
  activeHouseholds: number;
  monthlySubscriptionPerOrgUsd: number;
  monthlySeatPriceUsd: number;
  monthlySponsoredHouseholdFeeUsd: number;
  monthlyHostingCostUsd: number;
  monthlySupportCostUsd: number;
  monthlyNotificationCostPerHouseholdUsd: number;
  customerAcquisitionCostPerOrgUsd: number;
}

export const DEFAULT_PRICING_ASSUMPTIONS: PricingAssumptions = {
  partnerOrganizations: 10,
  participatingCentres: 15,
  activeWorkerSeats: 40,
  activeHouseholds: 2500,
  monthlySubscriptionPerOrgUsd: 25,
  monthlySeatPriceUsd: 2,
  monthlySponsoredHouseholdFeeUsd: 0.05,
  monthlyHostingCostUsd: 60,
  monthlySupportCostUsd: 220,
  monthlyNotificationCostPerHouseholdUsd: 0.02,
  customerAcquisitionCostPerOrgUsd: 40,
};

export interface PricingScenarioResult {
  isScenarioProjection: true;
  mrrUsd: number;
  arrUsd: number;
  variableOperatingCostUsd: number;
  totalMonthlyCostUsd: number;
  grossProfitMonthlyUsd: number;
  grossMarginPct: number | null;
  breakEvenOrganizations: number | null;
  estimatedUpfrontCashRequirementUsd: number;
}

export function calculatePricingScenario(input: PricingAssumptions): PricingScenarioResult {
  const orgs = Math.max(0, input.partnerOrganizations);
  const seats = Math.max(0, input.activeWorkerSeats);
  const households = Math.max(0, input.activeHouseholds);

  const subscriptionMrr = orgs * Math.max(0, input.monthlySubscriptionPerOrgUsd);
  const seatMrr = seats * Math.max(0, input.monthlySeatPriceUsd);
  const sponsoredMrr = households * Math.max(0, input.monthlySponsoredHouseholdFeeUsd);
  const mrrUsd = round2(subscriptionMrr + seatMrr + sponsoredMrr);
  const arrUsd = round2(mrrUsd * 12);

  const notificationCost = households * Math.max(0, input.monthlyNotificationCostPerHouseholdUsd);
  const variableOperatingCostUsd = round2(notificationCost);
  const fixedMonthlyCost = Math.max(0, input.monthlyHostingCostUsd) + Math.max(0, input.monthlySupportCostUsd);
  const totalMonthlyCostUsd = round2(fixedMonthlyCost + variableOperatingCostUsd);

  const grossProfitMonthlyUsd = round2(mrrUsd - totalMonthlyCostUsd);
  const grossMarginPct = mrrUsd > 0 ? round2((grossProfitMonthlyUsd / mrrUsd) * 100) : null;

  // Contribution per org based on average seats & households per org
  const contributionPerOrg =
    orgs > 0 ? (mrrUsd - variableOperatingCostUsd) / orgs : Math.max(0, input.monthlySubscriptionPerOrgUsd);
  const breakEvenOrganizations =
    contributionPerOrg > 0 ? Math.ceil(fixedMonthlyCost / contributionPerOrg) : null;

  // 3 months fixed runway + acquisition cost for assumed orgs
  const estimatedUpfrontCashRequirementUsd = round2(
    fixedMonthlyCost * 3 + orgs * Math.max(0, input.customerAcquisitionCostPerOrgUsd),
  );

  return {
    isScenarioProjection: true,
    mrrUsd,
    arrUsd,
    variableOperatingCostUsd,
    totalMonthlyCostUsd,
    grossProfitMonthlyUsd,
    grossMarginPct,
    breakEvenOrganizations,
    estimatedUpfrontCashRequirementUsd,
  };
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

// ---------------------------------------------------------------------------
// 3. Market Validation Prospect Pipeline (empty-first, zero fake sales)
// ---------------------------------------------------------------------------

export interface PartnerProspect {
  id: string;
  organization: string;
  prospectType: PartnerOrgType;
  contactStatus: 'not_contacted' | 'outreach_sent' | 'responded' | 'paused';
  interviewCompleted: boolean;
  productInterest: 'unknown' | 'low' | 'medium' | 'high';
  willingnessToPay: string;
  mainObjections: string;
  nextAction: string;
  updatedAt: string;
}

export function loadPartnerPipeline(): PartnerProspect[] {
  const rows = readJSON<PartnerProspect[]>(PIPELINE_KEY, []);
  return Array.isArray(rows) ? rows : [];
}

export function savePartnerPipeline(rows: readonly PartnerProspect[]): boolean {
  return writeJSON(PIPELINE_KEY, rows);
}

export function addPartnerProspect(
  existing: readonly PartnerProspect[],
  input: Omit<PartnerProspect, 'id' | 'updatedAt'>,
): { prospects: PartnerProspect[]; error: string | null } {
  if (!input.organization.trim()) {
    return { prospects: [...existing], error: 'Organization name is required.' };
  }
  const prospect: PartnerProspect = {
    ...input,
    id: createId('prs'),
    organization: input.organization.trim().slice(0, 120),
    willingnessToPay: input.willingnessToPay.trim().slice(0, 120),
    mainObjections: input.mainObjections.trim().slice(0, 300),
    nextAction: input.nextAction.trim().slice(0, 240),
    updatedAt: new Date().toISOString(),
  };
  return { prospects: [prospect, ...existing], error: null };
}

// ---------------------------------------------------------------------------
// 4. Privacy-Consented Demo Request Validator
// ---------------------------------------------------------------------------

export interface PartnerDemoRequestInput {
  organizationName: string;
  organizationType: PartnerOrgType;
  contactName: string;
  contactEmail: string;
  notes?: string;
  privacyConsent: boolean;
}

export function validatePartnerDemoRequest(input: PartnerDemoRequestInput): string | null {
  if (!input.privacyConsent) {
    return 'Explicit privacy consent is required before submitting a demo request.';
  }
  if (!input.organizationName.trim() || !input.contactName.trim()) {
    return 'Organization name and contact name are required.';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.contactEmail.trim())) {
    return 'Please provide a valid work email address.';
  }
  return null;
}
