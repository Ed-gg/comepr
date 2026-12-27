-- ============================================================
-- ComePR: Public Profiles, Follow/Friends System & Safe RPCs
-- ============================================================

-- 1. Optional privacy toggle on profiles (defaults to public activity)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS show_activity_public BOOLEAN NOT NULL DEFAULT TRUE;

-- 2. Following / Friends system (no messaging)
CREATE TABLE IF NOT EXISTS public.user_follows (
  follower_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  following_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (follower_id, following_id),
  CHECK (follower_id <> following_id)
);

CREATE INDEX IF NOT EXISTS idx_user_follows_follower ON public.user_follows(follower_id);
CREATE INDEX IF NOT EXISTS idx_user_follows_following ON public.user_follows(following_id);

ALTER TABLE public.user_follows ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Follow relationships are viewable by everyone" ON public.user_follows;
CREATE POLICY "Follow relationships are viewable by everyone"
  ON public.user_follows FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can follow others" ON public.user_follows;
CREATE POLICY "Users can follow others"
  ON public.user_follows FOR INSERT WITH CHECK (auth.uid() = follower_id);

DROP POLICY IF EXISTS "Users can unfollow others" ON public.user_follows;
CREATE POLICY "Users can unfollow others"
  ON public.user_follows FOR DELETE USING (auth.uid() = follower_id);

-- 3. Privacy-safe RPC for viewing another user's VISITED restaurants.
--    Returns ONLY restaurant_id and most recent visit date (NEVER private_notes, spend, or companions).
CREATE OR REPLACE FUNCTION public.get_public_user_visited(target_user_id UUID)
RETURNS TABLE (restaurant_id UUID, visited_at DATE)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT v.restaurant_id, MAX(v.visited_at) AS visited_at
  FROM public.visits v
  INNER JOIN public.profiles p ON p.id = v.user_id
  WHERE v.user_id = target_user_id
    AND (p.show_activity_public = TRUE OR p.id = auth.uid() OR public.is_admin())
  GROUP BY v.restaurant_id
  ORDER BY MAX(v.visited_at) DESC
  LIMIT 120;
$$;

-- 4. Privacy-safe RPC for viewing another user's WANT-TO-VISIT restaurants.
--    Returns ONLY restaurant_id and created_at (NEVER personal notes or priority).
CREATE OR REPLACE FUNCTION public.get_public_user_want_to_visit(target_user_id UUID)
RETURNS TABLE (restaurant_id UUID, created_at TIMESTAMPTZ)
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT w.restaurant_id, w.created_at
  FROM public.want_to_visit w
  INNER JOIN public.profiles p ON p.id = w.user_id
  WHERE w.user_id = target_user_id
    AND (p.show_activity_public = TRUE OR p.id = auth.uid() OR public.is_admin())
  ORDER BY w.created_at DESC
  LIMIT 120;
$$;
