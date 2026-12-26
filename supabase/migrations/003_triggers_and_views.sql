-- 1. Auto-create profile when a new user registers
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
DECLARE
  base_username TEXT;
  final_username TEXT;
BEGIN
  base_username := COALESCE(
    NEW.raw_user_meta_data->>'username',
    regexp_replace(split_part(NEW.email, '@', 1), '[^a-zA-Z0-9_]', '', 'g')
  );
  IF char_length(base_username) < 3 THEN
    base_username := 'foodie_' || substr(NEW.id::text, 1, 6);
  END IF;
  final_username := base_username;
  WHILE EXISTS (SELECT 1 FROM public.profiles WHERE username = final_username) LOOP
    final_username := base_username || '_' || floor(random() * 9000 + 1000)::text;
  END LOOP;

  INSERT INTO public.profiles (id, username, full_name, email, avatar_url)
  VALUES (
    NEW.id,
    final_username,
    COALESCE(NEW.raw_user_meta_data->>'full_name', final_username),
    NEW.email,
    NEW.raw_user_meta_data->>'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- 2. Auto-recalculate ComePR community rating when reviews change
CREATE OR REPLACE FUNCTION public.recalculate_restaurant_rating()
RETURNS TRIGGER AS $$
DECLARE
  target_id UUID;
BEGIN
  target_id := COALESCE(NEW.restaurant_id, OLD.restaurant_id);
  UPDATE public.restaurants
  SET
    comepr_avg_rating = (SELECT ROUND(AVG(rating)::numeric, 2) FROM public.reviews WHERE restaurant_id = target_id),
    comepr_review_count = (SELECT COUNT(*) FROM public.reviews WHERE restaurant_id = target_id),
    updated_at = NOW()
  WHERE id = target_id;
  RETURN NULL;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_recalculate_rating ON public.reviews;
CREATE TRIGGER trg_recalculate_rating
  AFTER INSERT OR UPDATE OR DELETE ON public.reviews
  FOR EACH ROW EXECUTE FUNCTION public.recalculate_restaurant_rating();

-- 3. Auto-mark municipality explored when user logs a visit
CREATE OR REPLACE FUNCTION public.mark_municipality_explored_on_visit()
RETURNS TRIGGER AS $$
DECLARE
  muni_id SMALLINT;
BEGIN
  SELECT municipality_id INTO muni_id FROM public.restaurants WHERE id = NEW.restaurant_id;
  IF muni_id IS NOT NULL THEN
    INSERT INTO public.user_municipality_progress (user_id, municipality_id, explored_manually)
    VALUES (NEW.user_id, muni_id, FALSE)
    ON CONFLICT (user_id, municipality_id) DO NOTHING;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS trg_mark_muni_explored ON public.visits;
CREATE TRIGGER trg_mark_muni_explored
  AFTER INSERT ON public.visits
  FOR EACH ROW EXECUTE FUNCTION public.mark_municipality_explored_on_visit();

-- 4. Duplicate restaurant detection RPC (used in Add Restaurant form)
CREATE OR REPLACE FUNCTION public.find_duplicate_restaurants(
  p_name TEXT,
  p_municipality_id SMALLINT DEFAULT NULL
)
RETURNS TABLE (
  id UUID,
  name TEXT,
  slug TEXT,
  address TEXT,
  municipality_id SMALLINT,
  similarity_score REAL
) AS $$
BEGIN
  RETURN QUERY
  SELECT
    r.id,
    r.name,
    r.slug,
    r.address,
    r.municipality_id,
    similarity(r.name, p_name) AS similarity_score
  FROM public.restaurants r
  WHERE
    similarity(r.name, p_name) > 0.35
    AND (p_municipality_id IS NULL OR r.municipality_id = p_municipality_id)
  ORDER BY similarity_score DESC
  LIMIT 5;
END;
$$ LANGUAGE plpgsql STABLE;