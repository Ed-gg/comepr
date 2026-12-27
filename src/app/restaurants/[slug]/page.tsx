import type { Metadata } from "next";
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
import { getGooglePlaceReviews } from "@/lib/google-reviews";
import { getSiteSettings } from "@/lib/site-settings";
import { StarRating } from "@/components/restaurants/StarRating";
import {
  RestaurantActions,
  type LatestVisitDetails,
} from "@/components/restaurants/RestaurantActions";
import { PhotoGallery } from "@/components/restaurants/PhotoGallery";
import { GoogleReviewsList } from "@/components/restaurants/GoogleReviewsList";
import {
  CommunityReviews,
  type CommunityReviewItem,
} from "@/components/restaurants/CommunityReviews";
import { formatPriceRange, getStatusBadge } from "@/lib/restaurants";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const supabase = await createClient();
  const { data: restaurant } = await supabase
    .from("restaurants")
    .select("name, description, primary_cuisine, main_photo_url, municipality:municipalities(name)")
    .eq("slug", slug)
    .maybeSingle();

  if (!restaurant) {
    return { title: "Restaurant Not Found" };
  }

  const town =
    (restaurant.municipality as unknown as { name?: string } | null)?.name ?? "Puerto Rico";
  const title = `${restaurant.name} — ${town}`;
  const description =
    restaurant.description ||
    `Discover ${restaurant.name}${restaurant.primary_cuisine ? ` (${restaurant.primary_cuisine})` : ""} in ${town}, Puerto Rico on ComePR.`;

  return {
    title,
    description,
    openGraph: {
      title: `${title} | ComePR`,
      description,
      images: restaurant.main_photo_url ? [{ url: restaurant.main_photo_url }] : undefined,
    },
  };
}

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

  const [user, siteSettings] = await Promise.all([getCurrentUser(), getSiteSettings()]);

  let visitCount = 0;
  let latestVisit: LatestVisitDetails | null = null;
  let isFavorite = false;
  let isWantToVisit = false;
  let isAdmin = false;
  let userLists: { id: string; title: string }[] = [];
  let initialCollectionIds: string[] = [];

  if (user) {
    const [
      { count: vCount },
      { data: latestVisitRow },
      { data: fav },
      { data: want },
      { data: lists },
      { data: profileRow },
    ] = await Promise.all([
      supabase
        .from("visits")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id),
      supabase
        .from("visits")
        .select("id, visited_at, rating, estimated_spend, companions, private_notes")
        .eq("user_id", user.id)
        .eq("restaurant_id", restaurant.id)
        .order("created_at", { ascending: false })
        .limit(1)
        .maybeSingle(),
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
        .from("custom_lists")
        .select("id, title")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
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
    isAdmin = profileRow?.role === "admin";
    userLists = lists ?? [];

    if (latestVisitRow) {
      const { data: journalRow } = await supabase
        .from("food_journal_entries")
        .select("experience")
        .eq("user_id", user.id)
        .eq("visit_id", latestVisitRow.id)
        .maybeSingle();

      latestVisit = {
        id: latestVisitRow.id,
        visited_at: latestVisitRow.visited_at,
        rating: latestVisitRow.rating,
        estimated_spend: latestVisitRow.estimated_spend,
        companions: latestVisitRow.companions,
        private_notes: latestVisitRow.private_notes,
        experience: journalRow?.experience ?? null,
      };
    }

    if (userLists.length > 0) {
      const { data: existingLinks } = await supabase
        .from("list_items")
        .select("list_id")
        .eq("restaurant_id", restaurant.id)
        .in(
          "list_id",
          userLists.map((l) => l.id)
        );
      initialCollectionIds = (existingLinks ?? []).map((row) => row.list_id);
    }
  }

  const hasVisited = visitCount > 0;

  const [
    googleReviews,
    { data: socialLinks },
    { data: galleryPhotos },
    { data: tagLinks },
    communityReviewsResult,
  ] = await Promise.all([
    getGooglePlaceReviews(restaurant.google_place_id),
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
    siteSettings.community_ratings_enabled
      ? supabase
          .from("reviews")
          .select(
            "id, user_id, rating, title, body, created_at, author:profiles(username, full_name, avatar_url, role)"
          )
          .eq("restaurant_id", restaurant.id)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
  ]);

  const communityReviewIds = (communityReviewsResult.data ?? []).map((r) => r.id);
  const repliesByReviewId = new Map<string, NonNullable<CommunityReviewItem["replies"]>>();

  if (siteSettings.community_ratings_enabled && communityReviewIds.length > 0) {
    const { data: replyRows, error: replyErr } = await supabase
      .from("review_replies")
      .select(
        "id, review_id, parent_reply_id, user_id, body, created_at, author:profiles(username, full_name, avatar_url, role)"
      )
      .in("review_id", communityReviewIds)
      .order("created_at", { ascending: true });

    if (!replyErr && replyRows) {
      for (const rep of replyRows) {
        const author = rep.author as unknown as {
          username?: string;
          full_name?: string | null;
          avatar_url?: string | null;
          role?: string;
        } | null;
        const list = repliesByReviewId.get(rep.review_id) ?? [];
        list.push({
          id: rep.id,
          review_id: rep.review_id,
          parent_reply_id: rep.parent_reply_id ?? null,
          user_id: rep.user_id,
          body: rep.body,
          created_at: rep.created_at,
          author: {
            username: author?.username ?? "user",
            full_name: author?.full_name ?? null,
            avatar_url: author?.avatar_url ?? null,
            role: author?.role ?? "user",
          },
        });
        repliesByReviewId.set(rep.review_id, list);
      }
    }
  }

  const communityReviews: CommunityReviewItem[] = (communityReviewsResult.data ?? []).map((r) => {
    const author = r.author as unknown as {
      username?: string;
      full_name?: string | null;
      avatar_url?: string | null;
      role?: string;
    } | null;
    return {
      id: r.id,
      user_id: r.user_id,
      rating: Number(r.rating),
      title: r.title,
      body: r.body,
      created_at: r.created_at,
      author: {
        username: author?.username ?? "user",
        full_name: author?.full_name ?? null,
        avatar_url: author?.avatar_url ?? null,
        role: author?.role ?? "user",
      },
      replies: repliesByReviewId.get(r.id) ?? [],
    };
  });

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

          {/* Ratings Cards (Google + optional ComePR Community) */}
          <div
            className={`grid grid-cols-1 gap-4 ${
              siteSettings.community_ratings_enabled ? "sm:grid-cols-2" : ""
            }`}
          >
            <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-400">
                Google Maps Rating
              </p>
              <div className="mt-2 flex items-center gap-2">
                <StarRating rating={restaurant.google_rating} size="md" />
                {restaurant.google_review_count !== null && (
                  <span className="text-xs text-slate-500">
                    ({restaurant.google_review_count}{" "}
                    {restaurant.google_review_count === 1 ? "review" : "reviews"})
                  </span>
                )}
              </div>
            </div>

            {siteSettings.community_ratings_enabled && (
              <div className="rounded-xl border border-brand-500/30 bg-white p-4 dark:bg-slate-900">
                <p className="text-xs font-semibold uppercase tracking-wide text-brand-500">
                  ComePR Community Rating
                </p>
                <div className="mt-2 flex items-center gap-2">
                  {restaurant.comepr_review_count > 0 && restaurant.comepr_avg_rating !== null ? (
                    <>
                      <StarRating rating={Number(restaurant.comepr_avg_rating)} size="md" />
                      <span className="text-xs text-slate-500">
                        ({restaurant.comepr_review_count}{" "}
                        {restaurant.comepr_review_count === 1 ? "review" : "reviews"})
                      </span>
                    </>
                  ) : (
                    <span className="text-xs text-slate-500">No community reviews yet</span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Mark Visited / Actions */}
          <RestaurantActions
            restaurantId={restaurant.id}
            slug={restaurant.slug}
            isLoggedIn={Boolean(user)}
            isVisited={hasVisited}
            visitCount={visitCount}
            latestVisit={latestVisit}
            isFavorite={isFavorite}
            isWantToVisit={isWantToVisit}
            userLists={userLists}
            initialCollectionIds={initialCollectionIds}
            communityRatingsEnabled={siteSettings.community_ratings_enabled}
          />

          {/* Photo Gallery */}
          <PhotoGallery
            restaurantId={restaurant.id}
            slug={restaurant.slug}
            currentCover={restaurant.main_photo_url}
            photos={galleryPhotos ?? []}
            canEdit={Boolean(isAdmin || (user && restaurant.created_by === user.id))}
          />

          {/* ComePR Community Reviews (controlled by Admin toggle) */}
          {siteSettings.community_ratings_enabled && (
            <CommunityReviews
              restaurantId={restaurant.id}
              slug={restaurant.slug}
              avgRating={
                restaurant.comepr_avg_rating !== null
                  ? Number(restaurant.comepr_avg_rating)
                  : null
              }
              reviewCount={restaurant.comepr_review_count ?? communityReviews.length}
              reviews={communityReviews}
              currentUserId={user?.id ?? null}
              isAdmin={isAdmin}
            />
          )}
        </div>

        {/* Sidebar Info + Google Maps Reviews */}
        <aside className="space-y-4">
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

          {/* Google Maps Reviews (under Location & Contact) */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-bold text-base">Google Maps Reviews</h3>
              <a
                href={mapsUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-brand-500 hover:underline"
              >
                See all <ExternalLink className="h-3 w-3" />
              </a>
            </div>

            {googleReviews.length === 0 ? (
              <p className="mt-3 text-xs text-slate-500">
                No Google Maps reviews available to preview right now.{" "}
                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="font-semibold text-brand-500 hover:underline"
                >
                  Open in Google Maps
                </a>{" "}
                to view reviews.
              </p>
            ) : (
              <GoogleReviewsList reviews={googleReviews} />
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
