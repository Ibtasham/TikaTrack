import { relations } from 'drizzle-orm';
import {
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';
import type { Profile } from '../types/index.ts';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull(),
  displayName: text('display_name'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const childProfiles = pgTable('child_profiles', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  dateOfBirth: text('date_of_birth').notNull(),
  relationship: text('relationship'),
  gender: text('gender'),
  profileData: jsonb('profile_data').$type<Profile>().notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const vaccinations = pgTable('vaccinations', {
  id: text('id').primaryKey(),
  profileId: text('profile_id')
    .references(() => childProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  vaccineId: text('vaccine_id').notNull(),
  doseNumber: integer('dose_number'),
  administeredDate: text('administered_date').notNull(),
  centre: text('centre'),
  status: text('status').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const growthMeasurements = pgTable('growth_measurements', {
  id: text('id').primaryKey(),
  profileId: text('profile_id')
    .references(() => childProfiles.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  measuredDate: text('measured_date').notNull(),
  heightCm: real('height_cm'),
  weightKg: real('weight_kg'),
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studioSessions = pgTable('studio_sessions', {
  id: serial('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  mode: text('mode').notNull(),
  prompt: text('prompt').notNull(),
  responseText: text('response_text'),
  modelUsed: text('model_used').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pushSubscriptions = pgTable('push_subscriptions', {
  id: text('id').primaryKey(),
  endpoint: text('endpoint').notNull().unique(),
  p256dh: text('p256dh').notNull(),
  auth: text('auth').notNull(),
  userUid: text('user_uid'),
  language: text('language').notNull().default('en'),
  timezoneOffsetMinutes: integer('timezone_offset_minutes').notNull().default(-360),
  quietHoursStart: text('quiet_hours_start').notNull().default('22:00'),
  quietHoursEnd: text('quiet_hours_end').notNull().default('07:00'),
  leadHours: integer('lead_hours').notNull().default(48),
  enabled: integer('enabled').notNull().default(1),
  dosesJson: jsonb('doses_json').$type<unknown[]>().notNull(),
  sentKeysJson: jsonb('sent_keys_json').$type<string[]>().notNull(),
  lastNotifiedAt: text('last_notified_at'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const organizations = pgTable('organizations', {
  id: text('id').primaryKey(),
  type: text('type').notNull(), // 'clinic' | 'ngo' | 'csr' | 'centre'
  name: text('name').notNull(),
  verifiedStatus: text('verified_status').notNull().default('unverified'),
  facilityCode: text('facility_code'),
  publicKeyJwk: jsonb('public_key_jwk').$type<Record<string, unknown>>(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const orgMembers = pgTable('org_members', {
  id: text('id').primaryKey(),
  orgId: text('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  role: text('role').notNull(), // 'org_admin' | 'clinician' | 'chw' | 'viewer'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const cohorts = pgTable('cohorts', {
  id: text('id').primaryKey(),
  orgId: text('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  name: text('name').notNull(),
  startDate: text('start_date').notNull(),
  targetChildren: integer('target_children').notNull().default(0),
  consentProtocolVersion: text('consent_protocol_version').notNull().default('v1'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const outreachTasks = pgTable('outreach_tasks', {
  id: text('id').primaryKey(),
  orgId: text('org_id').notNull(),
  cohortId: text('cohort_id'),
  childRef: text('child_ref').notNull(),
  antigenId: text('antigen_id').notNull(),
  doseLabel: text('dose_label').notNull(),
  dueDate: text('due_date').notNull(),
  status: text('status').notNull().default('pending'),
  assignedChwUid: text('assigned_chw_uid'),
  consentRecorded: integer('consent_recorded').notNull().default(1),
  attemptCount: integer('attempt_count').notNull().default(0),
  barrierCode: text('barrier_code').notNull().default('none'),
  rescheduledDate: text('rescheduled_date'),
  logsJson: jsonb('logs_json').$type<unknown[]>().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const doseAttestations = pgTable('dose_attestations', {
  id: text('id').primaryKey(),
  orgId: text('org_id')
    .references(() => organizations.id, { onDelete: 'cascade' })
    .notNull(),
  childRef: text('child_ref').notNull(),
  vaccineId: text('vaccine_id').notNull(),
  doseNumber: integer('dose_number'),
  administeredDate: text('administered_date').notNull(),
  batchNumber: text('batch_number'),
  signerUid: text('signer_uid').notNull(),
  signature: text('signature').notNull(),
  publicKeyJwk: jsonb('public_key_jwk').$type<Record<string, unknown>>().notNull(),
  signedAt: timestamp('signed_at').defaultNow().notNull(),
  revokedAt: timestamp('revoked_at'),
});

export const notificationPreferences = pgTable('notification_preferences', {
  id: text('id').primaryKey(),
  userUid: text('user_uid')
    .references(() => users.uid, { onDelete: 'cascade' })
    .notNull(),
  channel: text('channel').notNull(), // 'web_push' | 'email' | 'sms' | 'whatsapp'
  destination: text('destination').notNull(),
  enabled: integer('enabled').notNull().default(0),
  consentAt: timestamp('consent_at'),
  quietHoursStart: text('quiet_hours_start').notNull().default('22:00'),
  quietHoursEnd: text('quiet_hours_end').notNull().default('07:00'),
  language: text('language').notNull().default('en'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  childProfiles: many(childProfiles),
  studioSessions: many(studioSessions),
}));

export const childProfilesRelations = relations(childProfiles, ({ one, many }) => ({
  owner: one(users, {
    fields: [childProfiles.userUid],
    references: [users.uid],
  }),
  vaccinations: many(vaccinations),
  growthMeasurements: many(growthMeasurements),
}));

export const vaccinationsRelations = relations(vaccinations, ({ one }) => ({
  profile: one(childProfiles, {
    fields: [vaccinations.profileId],
    references: [childProfiles.id],
  }),
}));

export const growthMeasurementsRelations = relations(growthMeasurements, ({ one }) => ({
  profile: one(childProfiles, {
    fields: [growthMeasurements.profileId],
    references: [childProfiles.id],
  }),
}));

export const studioSessionsRelations = relations(studioSessions, ({ one }) => ({
  owner: one(users, {
    fields: [studioSessions.userUid],
    references: [users.uid],
  }),
}));
