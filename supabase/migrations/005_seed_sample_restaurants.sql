-- Sample Puerto Rico restaurants for local development.
-- Notice: google_rating, google_review_count, comepr_avg_rating, and comepr_review_count
-- are intentionally left NULL / 0 so no ratings are ever fabricated.
INSERT INTO public.restaurants (
  name, slug, description, address, municipality_id, latitude, longitude,
  price_range, primary_cuisine, status, is_approved, is_local_business, delivery_options
)
VALUES
(
  'La Casita Blanca',
  'la-casita-blanca-san-juan',
  'Iconic Santurce fonda serving traditional Puerto Rican criollo comfort food in a cozy, classic neighborhood house.',
  '351 Calle Tapia, Santurce, San Juan, PR 00912',
  (SELECT id FROM public.municipalities WHERE slug = 'san-juan'),
  18.4455, -66.0628, 2, 'Puerto Rican', 'open', true, true, ARRAY['Takeout']
),
(
  'El Mesón Sandwiches (Aguadilla)',
  'el-meson-sandwiches-aguadilla',
  'Beloved Puerto Rican sandwich chain famous for criollo bread sandwiches, breakfast combos, and local coffee.',
  'PR-2, Aguadilla, PR 00603',
  (SELECT id FROM public.municipalities WHERE slug = 'aguadilla'),
  18.4352, -67.1436, 1, 'Puerto Rican', 'open', true, true, ARRAY['Drive-Through', 'Takeout', 'Delivery']
),
(
  'La Estación',
  'la-estacion-fajardo',
  'Open-air Nuyorican BBQ and Caribbean smokehouse located in a converted gas station near Fajardo.',
  'Carr. 987 Km 4.0, Fajardo, PR 00738',
  (SELECT id FROM public.municipalities WHERE slug = 'fajardo'),
  18.3567, -65.6352, 3, 'BBQ', 'open', true, true, ARRAY['Takeout']
),
(
  'Brescia Pizza E Birra',
  'brescia-pizza-e-birra-aguada',
  'Artisanal wood-fired style pizza and craft beer hangout in the heart of Aguada.',
  'Calle Colón, Aguada, PR 00602',
  (SELECT id FROM public.municipalities WHERE slug = 'aguada'),
  18.3798, -67.1885, 2, 'Italian', 'open', true, true, ARRAY['Takeout']
),
(
  'Los Kioskos de Luquillo — La Parrilla',
  'la-parrilla-luquillo',
  'Classic Luquillo beachfront kiosk serving fresh mofongo, whole fried snapper, and alcapurrias steps from the ocean.',
  'Kiosko #2, PR-3, Luquillo, PR 00773',
  (SELECT id FROM public.municipalities WHERE slug = 'luquillo'),
  18.3822, -65.7289, 2, 'Seafood', 'open', true, true, ARRAY['Takeout']
),
(
  'Café Cuatro Sombras',
  'cafe-cuatro-sombras-san-juan',
  'Specialty coffee roaster and cafe in Old San Juan highlighting single-origin Yauco Puerto Rican coffee.',
  '259 Calle Recinto Sur, Old San Juan, PR 00901',
  (SELECT id FROM public.municipalities WHERE slug = 'san-juan'),
  18.4646, -66.1157, 2, 'Puerto Rican', 'open', true, true, ARRAY['Takeout']
),
(
  'Senpai Ramen',
  'senpai-ramen-mayaguez',
  'Popular western Puerto Rico spot for rich Japanese ramen bowls, gyoza, and Asian street food.',
  'Mayagüez, PR 00680',
  (SELECT id FROM public.municipalities WHERE slug = 'mayaguez'),
  18.2028, -67.1412, 2, 'Japanese', 'open', true, true, ARRAY['Takeout', 'Delivery']
),
(
  'Lola Eclectic Cuisine',
  'lola-eclectic-cuisine-ponce',
  'Vibrant downtown Ponce restaurant blending Puerto Rican ingredients with modern international dishes.',
  '56 Calle Cristina, Ponce, PR 00730',
  (SELECT id FROM public.municipalities WHERE slug = 'ponce'),
  18.0117, -66.6129, 3, 'Caribbean', 'open', true, true, ARRAY['Takeout']
)
ON CONFLICT (slug) DO NOTHING;