-- Helper function to check admin role
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.municipalities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurants ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_tags ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.restaurant_social_links ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.food_journal_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.visit_photos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.favorites ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.want_to_visit ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_lists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.list_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.custom_rankings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ranking_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_municipality_progress ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recently_viewed ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reports ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "Public profiles are viewable by everyone" ON public.profiles FOR SELECT USING (true);
CREATE POLICY "Users can update own profile" ON public.profiles FOR UPDATE USING (auth.uid() = id OR public.is_admin());

-- MUNICIPALITIES / CATEGORIES / TAGS (Public read, Admin write)
CREATE POLICY "Municipalities viewable by everyone" ON public.municipalities FOR SELECT USING (true);
CREATE POLICY "Categories viewable by everyone" ON public.categories FOR SELECT USING (true);
CREATE POLICY "Admins manage categories" ON public.categories FOR ALL USING (public.is_admin());
CREATE POLICY "Tags viewable by everyone" ON public.tags FOR SELECT USING (true);
CREATE POLICY "Admins manage tags" ON public.tags FOR ALL USING (public.is_admin());

-- RESTAURANTS & RELATED
CREATE POLICY "Approved restaurants viewable by everyone" ON public.restaurants
  FOR SELECT USING (is_approved = true OR created_by = auth.uid() OR public.is_admin());
CREATE POLICY "Authenticated users can submit restaurants" ON public.restaurants
  FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Creators or admins can update restaurants" ON public.restaurants
  FOR UPDATE USING (created_by = auth.uid() OR public.is_admin());
CREATE POLICY "Admins can delete restaurants" ON public.restaurants
  FOR DELETE USING (public.is_admin());

CREATE POLICY "Public read restaurant_categories" ON public.restaurant_categories FOR SELECT USING (true);
CREATE POLICY "Auth insert restaurant_categories" ON public.restaurant_categories FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Admin delete restaurant_categories" ON public.restaurant_categories FOR DELETE USING (public.is_admin());

CREATE POLICY "Public read restaurant_tags" ON public.restaurant_tags FOR SELECT USING (true);
CREATE POLICY "Auth insert restaurant_tags" ON public.restaurant_tags FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Admin delete restaurant_tags" ON public.restaurant_tags FOR DELETE USING (public.is_admin());

CREATE POLICY "Public read restaurant_photos" ON public.restaurant_photos FOR SELECT USING (true);
CREATE POLICY "Auth insert restaurant_photos" ON public.restaurant_photos FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Owner or admin delete restaurant_photos" ON public.restaurant_photos FOR DELETE USING (uploaded_by = auth.uid() OR public.is_admin());

CREATE POLICY "Public read restaurant_social_links" ON public.restaurant_social_links FOR SELECT USING (true);
CREATE POLICY "Auth manage restaurant_social_links" ON public.restaurant_social_links FOR ALL USING (auth.uid() IS NOT NULL);

-- VISITS (Strictly private to owner)
CREATE POLICY "Users manage own visits" ON public.visits FOR ALL USING (auth.uid() = user_id);

-- REVIEWS (Publicly viewable, owner-managed; private_notes filtered in UI/API)
CREATE POLICY "Reviews are viewable by everyone" ON public.reviews FOR SELECT USING (true);
CREATE POLICY "Users insert own reviews" ON public.reviews FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own reviews" ON public.reviews FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own reviews" ON public.reviews FOR DELETE USING (auth.uid() = user_id OR public.is_admin());

-- FOOD JOURNAL (Private by default; readable if is_public = true)
CREATE POLICY "Read own or public journal entries" ON public.food_journal_entries
  FOR SELECT USING (auth.uid() = user_id OR is_public = true);
CREATE POLICY "Users manage own journal entries" ON public.food_journal_entries
  FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own journal entries" ON public.food_journal_entries
  FOR UPDATE USING (auth.uid() = user_id);
CREATE POLICY "Users delete own journal entries" ON public.food_journal_entries
  FOR DELETE USING (auth.uid() = user_id);

-- VISIT PHOTOS
CREATE POLICY "Read own or public visit photos" ON public.visit_photos
  FOR SELECT USING (auth.uid() = user_id OR is_public = true);
CREATE POLICY "Users manage own visit photos" ON public.visit_photos
  FOR ALL USING (auth.uid() = user_id);

-- FAVORITES, WANT TO VISIT, PROGRESS, RECENTLY VIEWED (Private to owner)
CREATE POLICY "Users manage own favorites" ON public.favorites FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own want_to_visit" ON public.want_to_visit FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own municipality progress" ON public.user_municipality_progress FOR ALL USING (auth.uid() = user_id);
CREATE POLICY "Users manage own recently_viewed" ON public.recently_viewed FOR ALL USING (auth.uid() = user_id);

-- CUSTOM LISTS & ITEMS
CREATE POLICY "Read own or public lists" ON public.custom_lists
  FOR SELECT USING (auth.uid() = user_id OR is_public = true);
CREATE POLICY "Users manage own lists" ON public.custom_lists
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Read items of own or public lists" ON public.list_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.custom_lists l WHERE l.id = list_id AND (l.user_id = auth.uid() OR l.is_public = true))
  );
CREATE POLICY "Users manage items of own lists" ON public.list_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.custom_lists l WHERE l.id = list_id AND l.user_id = auth.uid())
  );

-- CUSTOM RANKINGS & ITEMS
CREATE POLICY "Read own or public rankings" ON public.custom_rankings
  FOR SELECT USING (auth.uid() = user_id OR is_public = true);
CREATE POLICY "Users manage own rankings" ON public.custom_rankings
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY "Read items of own or public rankings" ON public.ranking_items
  FOR SELECT USING (
    EXISTS (SELECT 1 FROM public.custom_rankings r WHERE r.id = ranking_id AND (r.user_id = auth.uid() OR r.is_public = true))
  );
CREATE POLICY "Users manage items of own rankings" ON public.ranking_items
  FOR ALL USING (
    EXISTS (SELECT 1 FROM public.custom_rankings r WHERE r.id = ranking_id AND r.user_id = auth.uid())
  );

-- REPORTS
CREATE POLICY "Users create reports" ON public.reports FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Users see own reports or admin sees all" ON public.reports FOR SELECT USING (reported_by = auth.uid() OR public.is_admin());
CREATE POLICY "Admins update reports" ON public.reports FOR UPDATE USING (public.is_admin());

-- STORAGE POLICIES
CREATE POLICY "Public read storage" ON storage.objects FOR SELECT USING (bucket_id IN ('avatars', 'restaurant-photos', 'visit-photos', 'collection-covers'));
CREATE POLICY "Auth upload storage" ON storage.objects FOR INSERT WITH CHECK (auth.uid() IS NOT NULL);
CREATE POLICY "Owner delete storage" ON storage.objects FOR DELETE USING (auth.uid() = owner);