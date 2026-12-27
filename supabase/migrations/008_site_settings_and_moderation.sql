-- ============================================================
-- ComePR: Site Settings, Seasonal Themes, Audit Log & Moderation
-- ============================================================

-- 1. Singleton site settings table (id = 1)
CREATE TABLE IF NOT EXISTS public.site_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  theme_preset TEXT NOT NULL DEFAULT 'classic',
  custom_brand_hex TEXT NOT NULL DEFAULT '#f25a19',
  custom_visited_hex TEXT NOT NULL DEFAULT '#10b981',
  announcement_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  announcement_text TEXT,
  announcement_link TEXT,
  -- Community ratings paused by default until moderation/automation is ready
  community_ratings_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  auto_approve_submissions BOOLEAN NOT NULL DEFAULT FALSE,
  updated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.site_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Site settings viewable by everyone" ON public.site_settings;
CREATE POLICY "Site settings viewable by everyone"
  ON public.site_settings FOR SELECT USING (true);

DROP POLICY IF EXISTS "Admins manage site settings" ON public.site_settings;
CREATE POLICY "Admins manage site settings"
  ON public.site_settings FOR ALL USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- 2. Moderation metadata on restaurants (additive, nullable)
ALTER TABLE public.restaurants
  ADD COLUMN IF NOT EXISTS moderation_note TEXT,
  ADD COLUMN IF NOT EXISTS moderated_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS moderated_at TIMESTAMPTZ;

-- 3. Allow admins to delete resolved/dismissed reports
DROP POLICY IF EXISTS "Admins delete reports" ON public.reports;
CREATE POLICY "Admins delete reports"
  ON public.reports FOR DELETE USING (public.is_admin());

-- 4. Admin audit log for tracking moderation and site configuration actions
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  actor_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  target_type TEXT NOT NULL,
  target_id TEXT,
  summary TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_admin_audit_logs_created_at
  ON public.admin_audit_logs(created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Admins read audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins read audit logs"
  ON public.admin_audit_logs FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admins insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins insert audit logs"
  ON public.admin_audit_logs FOR INSERT WITH CHECK (public.is_admin());
