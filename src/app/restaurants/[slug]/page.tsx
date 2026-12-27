import Link from "next/link";
import { notFound } from "next/navigation";
import {
  MapPin,
  Phone,
  Globe,
  ExternalLink,
  Check,
  UtensilsCrossed,
  Clock,
  ArrowLeft,
} from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/auth-server";
import { StarRating } from "@/components/restaurants/StarRating";
import { RestaurantActions } from "@/components/restaurants/RestaurantActions";
import { PhotoGallery } from "@/components/restaurants/PhotoGallery";
import { Avatar } from "@/components/profile/Avatar";
import { formatPriceRange, getStatusBadge } from "@/lib/restaurants";

export default async function RestaurantDetailsPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const supabase = await createClient();

  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("*, municipality:municipalities(id, name, slug, region, latitude, longitude)")
    .eq("slug", slug)
    .single();

  if (!restaurant) notFound();

  const user = await getCurrentUser();

  let visitCount = 0;
  let isFavorite = false;
  let isWantToVisit = false;
  let userReview: {
    id: string;
    rating: number;
    title: string | null;
    body: string | null;
    private_notes: string | null;
  } | null = null;
  let userLists: { id: string; title: string }[] = [];

  if (user) {
    const [
      { count: vCount },
      { data: fav },
      { data: want },
      { data: uReview },
      { data: lists },
    ] = await Promise.all([
      supabase
        .from("visits")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id),
      supabase
        .from("favorites")
        .select("restaurant_id")
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id)
        .maybeSingle(),
      supabase
        .from("want_to_visit")
        .select("id")
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id)
        .maybeSingle(),
      supabase
        .from("reviews")
        .select("id, rating, title, body, private_notes")
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id)
        .maybeSingle(),
      supabase
        .from("custom_lists")
        .select("id, title")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("recently_viewed")
        .upsert(
          { user_id: user.id, restaurant_id: restaurant.id, viewed_at: new Date().toISOString() },
          { onConflict: "user_id,restaurant_id" }
        ),
    ]);

    visitCount = vCount ?? 0;
    isFavorite = Boolean(fav);
    isWantToVisit = Boolean(want);
    userReview = uReview ?? null;
    userLists = lists ?? [];
  }

  const hasVisited = visitCount > 0;

  const [{ data: reviews }, { data: socialLinks }, { data: galleryPhotos }, { data: tagLinks }] =
    await Promise.all([
      supabase
        .from("reviews")
        .select("*, profile:profiles(username, full_name, avatar_url)")
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: false }),
      supabase.from("restaurant_social_links").select("*").eq("restaurant_id", restaurant.id),
      supabase
        .from("restaurant_photos")
        .select("id, url")
        .eq("restaurant_id", restaurant.id)
        .order("is_primary", { ascending: false }),
      supabase
        .from("restaurant_tags")
        .select("tag:tags(name)")
        .eq("restaurant_id", restaurant.id),
    ]);

  const restaurantTags = (tagLinks ?? [])
    .map((row) => (row.tag as unknown as { name: string } | null)?.name)
    .filter((name): name is string => Boolean(name));

  const badge = getStatusBadge(restaurant.status);
  const mapsUrl =
    restaurant.google_maps_url ||
    (restaurant.latitude && restaurant.longitude
      ? `https://www.google.com/maps/search/?api=1&query=${restaurant.latitude},${restaurant.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
          restaurant.name + " " + restaurant.address
        )}`);

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        href="/explore"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-500 hover:text-brand-500 mb-4"
      >
        <ArrowLeft className="h-4 w-4" /> Back to Explore
      </Link>

      {/* Hero Photo */}
      <div className="relative h-64 sm:h-80 w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 dark:border-slate-800 dark:bg-slate-900">
        {restaurant.main_photo_url ? (
          <img
            src={restaurant.main_photo_url}
            alt={restaurant.name}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-slate-400">
            <UtensilsCrossed className="h-12 w-12" />
            <span className="text-sm font-medium">No photo uploaded yet</span>
          </div>
        )}
        <div className="absolute left-4 top-4 flex flex-wrap gap-2">
          <span className={`rounded-full px-3 py-1 text-xs font-semibold shadow ${badge.className}`}>
            {badge.label}
          </span>
          {hasVisited && (
            <span className="inline-flex items-center gap-1 rounded-full bg-visited-500 px-3 py-1 text-xs font-semibold text-white shadow">
              <Check className="h-3.5 w-3.5" /> Visited ({visitCount})
            </span>
          )}
        </div>
      </div>

      {/* Main Content */}
      <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-extrabold">{restaurant.name}</h1>
              <span className="text-base font-bold text-slate-500">
                {formatPriceRange(restaurant.price_range)}
              </span>
            </div>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
              <MapPin className="h-4 w-4 text-brand-500" />
              <span>{restaurant.municipality?.name}, Puerto Rico</span>
              {restaurant.primary_cuisine && (
                <>
                  <span>•</span>
                  <span>{restaurant.primary_cuisine}</span>
                </>
              )}
            </p>
            {restaurantTags.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {restaurantTags.map((tag) => (
                  <Link
                    key={tag}
                    href={`/explore?q=${encodeURIComponent(tag)}`}
                    className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-brand-500/15 hover:text-brand-500 transition-colors dark:bg-slate-800 dark:text-slate-300"
                  >
                    {tag}
                  </Link>
                ))}
              </div>
            )}
            {restaurant.description && (
              <p className="mt-4 text-base leading-relaxed text-slate-700 dark:text-slate-300">
                {restaurant.description}
              </p>
            )}
          </div>

          {/* Separate Ratings Cards */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                ComePR Community Rating
              </p>
              <div className="mt-2 flex items-center gap-2">
                <StarRating rating={restaurant.comepr_avg_rating} size="md" />
                <span className="text-xs text-slate-500">
                  ({restaurant.comepr_review_count}{" "}
                  {restaurant.comepr_review_count === 1 ? "review" : "reviews"})
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Google Rating (Separate)
              </p>
              <div className="mt-2 flex items-center gap-2">
                <StarRating rating={restaurant.google_rating} size="md" />
                {restaurant.google_review_count !== null && (
                  <span className="text-xs text-slate-500">
                    ({restaurant.google_review_count} reviews)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Photo Gallery */}
          <PhotoGallery
            restaurantId={restaurant.id}
            slug={restaurant.slug}
            currentCover={restaurant.main_photo_url}
            photos={galleryPhotos ?? []}
            canEdit={Boolean(user)}
          />

          {/* Reviews Section */}
          <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
            <h2 className="text-xl font-bold">Community Reviews</h2>
            {!reviews || reviews.length === 0 ? (
              <p className="mt-3 text-sm text-slate-500">
                No ComePR reviews yet. Be the first to rate and review this spot!
              </p>
            ) : (
              <div className="mt-4 space-y-4">
                {reviews.map((rev) => {
                  const displayName =
                    rev.profile?.full_name || rev.profile?.username || "ComePR User";
                  return (
                    <div
                      key={rev.id}
                      className="flex items-start gap-3 border-b border-slate-100 pb-4 last:border-0 last:pb-0 dark:border-slate-800"
                    >
                      <Avatar
                        src={rev.profile?.avatar_url}
                        name={displayName}
                        size="md"
                        className="mt-0.5 ring-1 ring-slate-200 dark:ring-slate-700"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold">{displayName}</span>
                          <StarRating rating={rev.rating} />
                        </div>
                        {rev.title && <p className="mt-1 text-sm font-semibold">{rev.title}</p>}
                        {rev.body && (
                          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
                            {rev.body}
                          </p>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Sidebar Info + Interactive Actions */}
        <aside className="space-y-4">
          <RestaurantActions
            restaurantId={restaurant.id}
            slug={restaurant.slug}
            isLoggedIn={Boolean(user)}
            isVisited={hasVisited}
            visitCount={visitCount}
            isFavorite={isFavorite}
            isWantToVisit={isWantToVisit}
            userReview={userReview}
            userLists={userLists}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3 text-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="font-bold text-base">Location &amp; Contact</h3>
            <p className="flex items-start gap-2 text-slate-600 dark:text-slate-300">
              <MapPin className="h-4 w-4 text-brand-500 shrink-0 mt-0.5" />
              <span>{restaurant.address}</span>
            </p>
            {restaurant.phone && (
              <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Phone className="h-4 w-4 text-brand-500 shrink-0" />
                <a href={`tel:${restaurant.phone}`} className="hover:underline">
                  {restaurant.phone}
                </a>
              </p>
            )}
            {restaurant.website && (
              <p className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
                <Globe className="h-4 w-4 text-brand-500 shrink-0" />
                <a
                  href={restaurant.website}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate hover:underline"
                >
                  Official Website
                </a>
              </p>
            )}
            <a
              href={mapsUrl}
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-600"
            >
              Open in Google Maps <ExternalLink className="h-4 w-4" />
            </a>

            {restaurant.delivery_options && restaurant.delivery_options.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase text-slate-400 mb-2">
                  Service Options
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {restaurant.delivery_options.map((opt: string) => (
                    <span
                      key={opt}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium dark:bg-slate-800"
                    >
                      {opt}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {socialLinks && socialLinks.length > 0 && (
              <div className="pt-3 border-t border-slate-100 dark:border-slate-800">
                <p className="text-xs font-semibold uppercase text-slate-400 mb-2">Social Links</p>
                <div className="flex flex-wrap gap-2">
                  {socialLinks.map((link) => (
                    <a
                      key={link.id}
                      href={link.url}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-medium capitalize hover:border-brand-400 dark:border-slate-700"
                    >
                      {link.label || link.platform}
                    </a>
                  ))}
                </div>
              </div>
            )}

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2 text-xs text-slate-400">
              <Clock className="h-3.5 w-3.5" />
              <span>Check Google Maps link for latest hours.</span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}