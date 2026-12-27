-- ============================================================
-- ComePR: User Ban Controls & Site Bug/Feature Reports
-- ============================================================

-- 1. Ban fields on profiles (additive, safe)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS banned_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ban_reason TEXT;

-- 2. Site-wide bug reports & feature requests (distinct from restaurant reports)
CREATE TABLE IF NOT EXISTS public.site_feedback (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  category TEXT NOT NULL DEFAULT 'bug' CHECK (category IN ('bug', 'feature_request', 'wrong_data', 'other')),
  message TEXT NOT NULL CHECK (char_length(message) >= 5 AND char_length(message) <= 2000),
  page_url TEXT,
  contact_email TEXT,
  user_id UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'in_progress', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_site_feedback_status_created
  ON public.site_feedback(status, created_at DESC);

ALTER TABLE public.site_feedback ENABLE ROW LEVEL SECURITY;

-- Anyone (logged-in or anonymous) can report a site bug or request
DROP POLICY IF EXISTS "Anyone can submit site feedback" ON public.site_feedback;
CREATE POLICY "Anyone can submit site feedback"
  ON public.site_feedback FOR INSERT WITH CHECK (true);

-- Only admins can view, update, or delete site feedback
DROP POLICY IF EXISTS "Admins read site feedback" ON public.site_feedback;
CREATE POLICY "Admins read site feedback"
  ON public.site_feedback FOR SELECT USING (public.is_admin());

DROP POLICY IF EXISTS "Admins update site feedback" ON public.site_feedback;
CREATE POLICY "Admins update site feedback"
  ON public.site_feedback FOR UPDATE USING (public.is_admin());

DROP POLICY IF EXISTS "Admins delete site feedback" ON public.site_feedback;
CREATE POLICY "Admins delete site feedback"
  ON public.site_feedback FOR DELETE USING (public.is_admin());
