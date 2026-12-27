-- ============================================================
-- ComePR: Threaded Replies on Community Reviews (X/Twitter style)
-- ============================================================

CREATE TABLE IF NOT EXISTS public.review_replies (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  review_id UUID NOT NULL REFERENCES public.reviews(id) ON DELETE CASCADE,
  parent_reply_id UUID REFERENCES public.review_replies(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  body TEXT NOT NULL CHECK (char_length(body) >= 1 AND char_length(body) <= 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_review_replies_review_created
  ON public.review_replies(review_id, created_at ASC);

CREATE INDEX IF NOT EXISTS idx_review_replies_parent
  ON public.review_replies(parent_reply_id);

ALTER TABLE public.review_replies ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Review replies are viewable by everyone" ON public.review_replies;
CREATE POLICY "Review replies are viewable by everyone"
  ON public.review_replies FOR SELECT USING (true);

DROP POLICY IF EXISTS "Authenticated users can reply to reviews" ON public.review_replies;
CREATE POLICY "Authenticated users can reply to reviews"
  ON public.review_replies FOR INSERT WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update own review replies" ON public.review_replies;
CREATE POLICY "Users can update own review replies"
  ON public.review_replies FOR UPDATE USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users or admins can delete review replies" ON public.review_replies;
CREATE POLICY "Users or admins can delete review replies"
  ON public.review_replies FOR DELETE USING (auth.uid() = user_id OR public.is_admin());
