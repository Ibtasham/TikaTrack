-- Formal PostgreSQL Row-Level Security (RLS), CHECK constraints, and
-- performance indexes for TikaTrack multi-tenant and family tables.
-- Safe to run repeatedly (idempotent).
--
-- Backend contract: authenticated DB transactions should execute:
--   SELECT set_config('app.current_user_uid', '<verified_firebase_uid>', true);
-- before querying user-owned or organization-scoped tables.

-- 1. CHECK constraints (only added when absent)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_org_type') THEN
    ALTER TABLE organizations
      ADD CONSTRAINT chk_org_type CHECK (type IN ('clinic', 'ngo', 'csr', 'centre'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_org_member_role') THEN
    ALTER TABLE org_members
      ADD CONSTRAINT chk_org_member_role CHECK (role IN ('org_admin', 'clinician', 'chw', 'viewer'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_outreach_task_status') THEN
    ALTER TABLE outreach_tasks
      ADD CONSTRAINT chk_outreach_task_status CHECK (
        status IN (
          'pending', 'attempted', 'contact_attempted', 'caregiver_contacted',
          'visit_planned', 'rescheduled', 'completed', 'unable_to_contact',
          'referred', 'refused', 'relocated', 'cancelled'
        )
      );
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_notif_channel') THEN
    ALTER TABLE notification_preferences
      ADD CONSTRAINT chk_notif_channel CHECK (channel IN ('web_push', 'email', 'sms', 'whatsapp'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_notif_language') THEN
    ALTER TABLE notification_preferences
      ADD CONSTRAINT chk_notif_language CHECK (language IN ('en', 'bn'));
  END IF;

  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'chk_attempt_count_nonneg') THEN
    ALTER TABLE outreach_tasks
      ADD CONSTRAINT chk_attempt_count_nonneg CHECK (attempt_count >= 0);
  END IF;
END $$;

-- 2. Performance & tenant-scoped query indexes
CREATE INDEX IF NOT EXISTS idx_child_profiles_user_uid ON child_profiles (user_uid, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_vaccinations_profile_date ON vaccinations (profile_id, administered_date DESC);
CREATE INDEX IF NOT EXISTS idx_vaccinations_user_uid ON vaccinations (user_uid);
CREATE INDEX IF NOT EXISTS idx_growth_profile_date ON growth_measurements (profile_id, measured_date DESC);
CREATE INDEX IF NOT EXISTS idx_studio_sessions_user_uid ON studio_sessions (user_uid, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_org_members_org_user ON org_members (org_id, user_uid);
CREATE INDEX IF NOT EXISTS idx_org_members_user_uid ON org_members (user_uid);
CREATE INDEX IF NOT EXISTS idx_cohorts_org_id ON cohorts (org_id, start_date DESC);
CREATE INDEX IF NOT EXISTS idx_outreach_org_status_due ON outreach_tasks (org_id, status, due_date);
CREATE INDEX IF NOT EXISTS idx_outreach_assigned_chw ON outreach_tasks (assigned_chw_uid, status);
CREATE INDEX IF NOT EXISTS idx_attestations_org_child ON dose_attestations (org_id, child_ref);
CREATE INDEX IF NOT EXISTS idx_notif_prefs_user_uid ON notification_preferences (user_uid, channel);

-- 3. Enable Row-Level Security (RLS) on every user and multi-tenant table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE child_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE vaccinations ENABLE ROW LEVEL SECURITY;
ALTER TABLE growth_measurements ENABLE ROW LEVEL SECURITY;
ALTER TABLE studio_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE push_subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE org_members ENABLE ROW LEVEL SECURITY;
ALTER TABLE cohorts ENABLE ROW LEVEL SECURITY;
ALTER TABLE outreach_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE dose_attestations ENABLE ROW LEVEL SECURITY;
ALTER TABLE notification_preferences ENABLE ROW LEVEL SECURITY;

-- 4. User-owned RLS policies (fail-closed when app.current_user_uid is unset)
DROP POLICY IF EXISTS users_self_access ON users;
CREATE POLICY users_self_access ON users
  USING (uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS child_profiles_owner_access ON child_profiles;
CREATE POLICY child_profiles_owner_access ON child_profiles
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS vaccinations_owner_access ON vaccinations;
CREATE POLICY vaccinations_owner_access ON vaccinations
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS growth_owner_access ON growth_measurements;
CREATE POLICY growth_owner_access ON growth_measurements
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS studio_sessions_owner_access ON studio_sessions;
CREATE POLICY studio_sessions_owner_access ON studio_sessions
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS push_subs_owner_access ON push_subscriptions;
CREATE POLICY push_subs_owner_access ON push_subscriptions
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

DROP POLICY IF EXISTS notif_prefs_owner_access ON notification_preferences;
CREATE POLICY notif_prefs_owner_access ON notification_preferences
  USING (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''))
  WITH CHECK (user_uid = NULLIF(current_setting('app.current_user_uid', true), ''));

-- 5. Organization-scoped multi-tenant RLS policies
DROP POLICY IF EXISTS organizations_member_read ON organizations;
CREATE POLICY organizations_member_read ON organizations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = organizations.id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
    )
  );

DROP POLICY IF EXISTS organizations_admin_write ON organizations;
CREATE POLICY organizations_admin_write ON organizations
  FOR UPDATE
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = organizations.id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role = 'org_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = organizations.id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role = 'org_admin'
    )
  );

DROP POLICY IF EXISTS org_members_self_or_admin ON org_members;
CREATE POLICY org_members_self_or_admin ON org_members
  FOR SELECT
  USING (
    user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
    OR EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = org_members.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role = 'org_admin'
    )
  );

DROP POLICY IF EXISTS org_members_admin_mutate ON org_members;
CREATE POLICY org_members_admin_mutate ON org_members
  FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = org_members.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role = 'org_admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = org_members.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role = 'org_admin'
    )
  );

DROP POLICY IF EXISTS cohorts_tenant_access ON cohorts;
CREATE POLICY cohorts_tenant_access ON cohorts
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = cohorts.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = cohorts.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role IN ('org_admin', 'clinician')
    )
  );

DROP POLICY IF EXISTS outreach_tasks_tenant_access ON outreach_tasks;
CREATE POLICY outreach_tasks_tenant_access ON outreach_tasks
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = outreach_tasks.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = outreach_tasks.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role IN ('org_admin', 'clinician', 'chw')
    )
  );

DROP POLICY IF EXISTS attestations_tenant_read ON dose_attestations;
CREATE POLICY attestations_tenant_read ON dose_attestations
  FOR SELECT
  USING (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = dose_attestations.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
    )
  );

DROP POLICY IF EXISTS attestations_clinician_write ON dose_attestations;
CREATE POLICY attestations_clinician_write ON dose_attestations
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM org_members m
      WHERE m.org_id = dose_attestations.org_id
        AND m.user_uid = NULLIF(current_setting('app.current_user_uid', true), '')
        AND m.role IN ('org_admin', 'clinician')
    )
  );
