"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/restaurants-server";
import { getSiteSettings } from "@/lib/site-settings";
import { notifyAdminRestaurantSubmission } from "@/lib/notifications";
import { getSiteUrl } from "@/lib/site-url";

function isSafeUrl(val: string): boolean {
  if (val.startsWith("/api/places/photo?")) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

const optionalSafeUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .transform((v) => (v && v.length > 0 ? v : null))
  .refine((v) => v === null || isSafeUrl(v), {
    message: "URL must start with http:// or https://",
  });

const restaurantSchema = z.object({
  name: z.string().trim().min(2, "Restaurant name is required.").max(120),
  municipality_id: z.string().trim().min(1, "Municipality is required."),
  address: z.string().trim().min(3, "Address is required.").max(300),
  primary_cuisine: z.string().trim().max(80).nullable(),
  description: z.string().trim().max(2000).nullable(),
  price_range: z.number().int().min(1).max(4),
  phone: z.string().trim().max(40).nullable(),
  website: optionalSafeUrl,
  google_maps_url: optionalSafeUrl,
  google_place_id: z.string().trim().max(200).nullable(),
  main_photo_url: optionalSafeUrl,
  latitude: z.number().min(-90).max(90).nullable(),
  longitude: z.number().min(-180).max(180).nullable(),
  google_rating: z.number().min(0).max(5).nullable(),
  google_review_count: z.number().int().min(0).nullable(),
  is_local_business: z.boolean(),
});

function makeSlug(name: string): string {
  return (
    name
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") +
    "-" +
    Math.floor(Math.random() * 9000 + 1000)
  );
}

export async function addRestaurant(
  formData: FormData
): Promise<{ error?: string; pending?: boolean }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  const isAdmin = profile?.role === "admin";

  const name = String(formData.get("name") || "").trim();
  const municipalityId = String(formData.get("municipality_id") || "");
  const address = String(formData.get("address") || "").trim();
  const primaryCuisine = String(formData.get("primary_cuisine") || "").trim() || null;
  const description = String(formData.get("description") || "").trim() || null;
  const priceRange = Number(formData.get("price_range") || 2);
  const phone = String(formData.get("phone") || "").trim() || null;
  const website = String(formData.get("website") || "").trim() || null;
  const googleMapsUrl = String(formData.get("google_maps_url") || "").trim() || null;
  const googlePlaceId = String(formData.get("google_place_id") || "").trim() || null;
  const mainPhotoUrl = String(formData.get("main_photo_url") || "").trim() || null;

  const latRaw = formData.get("latitude");
  const lngRaw = formData.get("longitude");
  const gRatingRaw = formData.get("google_rating");
  const gCountRaw = formData.get("google_review_count");

  const latitude = latRaw && String(latRaw) !== "" ? Number(latRaw) : null;
  const longitude = lngRaw && String(lngRaw) !== "" ? Number(lngRaw) : null;
  const googleRating = gRatingRaw && String(gRatingRaw) !== "" ? Number(gRatingRaw) : null;
  const googleReviewCount = gCountRaw && String(gCountRaw) !== "" ? Number(gCountRaw) : null;
  const isLocalBusiness = formData.get("is_local_business") === "on";

  const parsedInput = restaurantSchema.safeParse({
    name,
    municipality_id: municipalityId,
    address,
    primary_cuisine: primaryCuisine,
    description,
    price_range: Number.isFinite(priceRange) ? priceRange : 2,
    phone,
    website,
    google_maps_url: googleMapsUrl,
    google_place_id: googlePlaceId,
    main_photo_url: mainPhotoUrl,
    latitude: latitude !== null && Number.isFinite(latitude) ? latitude : null,
    longitude: longitude !== null && Number.isFinite(longitude) ? longitude : null,
    google_rating: googleRating !== null && Number.isFinite(googleRating) ? googleRating : null,
    google_review_count:
      googleReviewCount !== null && Number.isFinite(googleReviewCount)
        ? Math.round(googleReviewCount)
        : null,
    is_local_business: isLocalBusiness,
  });

  if (!parsedInput.success) {
    return {
      error: parsedInput.error.issues[0]?.message || "Please check your restaurant details.",
    };
  }

  const valid = parsedInput.data;
  const siteSettings = await getSiteSettings();
  const autoApprove = isAdmin || siteSettings.auto_approve_submissions;

  // Auto-reject duplicates (by Google Place ID or matching Name + Municipality)
  if (googlePlaceId) {
    const { data: existingByPlace } = await supabase
      .from("restaurants")
      .select("id, name")
      .eq("google_place_id", googlePlaceId)
      .maybeSingle();

    if (existingByPlace) {
      return {
        error: `Auto-rejected: "${existingByPlace.name}" is already in ComePR (or pending review).`,
      };
    }
  }

  const { data: existingByName } = await supabase
    .from("restaurants")
    .select("id, name")
    .eq("municipality_id", municipalityId)
    .ilike("name", name)
    .maybeSingle();

  if (existingByName) {
    return {
      error: `Auto-rejected: "${existingByName.name}" already exists in this municipality.`,
    };
  }

  const slug = makeSlug(name);

  // Parse up to 6 gallery photos supplied by the Google Places quick-fill form
  let galleryPhotoUrls: string[] = [];
  const galleryRaw = formData.get("gallery_photo_urls");
  if (galleryRaw && String(galleryRaw).trim()) {
    try {
      const parsed = JSON.parse(String(galleryRaw));
      if (Array.isArray(parsed)) {
        galleryPhotoUrls = parsed
          .filter(
            (u): u is string =>
              typeof u === "string" && u.trim().length > 0 && isSafeUrl(u.trim())
          )
          .slice(0, 6);
      }
    } catch {
      // Ignore invalid JSON; fall back below
    }
  }

  // Fallback: if we have a Google Place ID and fewer than 6 photos, fetch up to 6 from Places API
  if (googlePlaceId && galleryPhotoUrls.length < 2 && process.env.GOOGLE_MAPS_API_KEY) {
    try {
      const placeRes = await fetch(
        `https://places.googleapis.com/v1/places/${encodeURIComponent(googlePlaceId)}`,
        {
          headers: {
            "X-Goog-Api-Key": process.env.GOOGLE_MAPS_API_KEY,
            "X-Goog-FieldMask": "photos",
          },
        }
      );
      if (placeRes.ok) {
        const placeData = (await placeRes.json()) as { photos?: { name?: string }[] };
        const fetchedUrls = (placeData.photos ?? [])
          .slice(0, 6)
          .map((ph) => ph.name)
          .filter((n): n is string => Boolean(n))
          .map((n) => `/api/places/photo?name=${encodeURIComponent(n)}`);
        if (fetchedUrls.length > 0) {
          galleryPhotoUrls = fetchedUrls;
        }
      }
    } catch {
      // Non-fatal: restaurant will still be saved with its main photo
    }
  }

  if (galleryPhotoUrls.length === 0 && mainPhotoUrl) {
    galleryPhotoUrls = [mainPhotoUrl];
  }

  const effectiveMainPhoto = mainPhotoUrl || galleryPhotoUrls[0] || null;

  const { data: inserted, error } = await supabase
    .from("restaurants")
    .insert({
      name: valid.name,
      slug,
      municipality_id: valid.municipality_id,
      address: valid.address,
      primary_cuisine: valid.primary_cuisine,
      description: valid.description,
      price_range: valid.price_range,
      phone: valid.phone,
      website: valid.website,
      google_maps_url: valid.google_maps_url,
      google_place_id: valid.google_place_id,
      main_photo_url: effectiveMainPhoto,
      latitude: valid.latitude,
      longitude: valid.longitude,
      google_rating: valid.google_rating,
      google_review_count: valid.google_review_count,
      is_local_business: valid.is_local_business,
      is_approved: autoApprove,
      created_by: user.id,
    })
    .select("id")
    .single();

  if (error || !inserted) {
    return { error: error?.message || "Failed to save restaurant." };
  }

  // Save up to 6 gallery photos into restaurant_photos
  if (galleryPhotoUrls.length > 0) {
    const photoRows = galleryPhotoUrls.slice(0, 6).map((url, idx) => ({
      restaurant_id: inserted.id,
      uploaded_by: user.id,
      url,
      is_primary: idx === 0,
    }));
    await supabase.from("restaurant_photos").insert(photoRows);
  }

  // Auto-assign matching tags so the new restaurant immediately appears in tag searches
  const { data: allTags } = await supabase.from("tags").select("id, name");
  if (allTags && allTags.length > 0) {
    const hay = `${name} ${primaryCuisine || ""} ${description || ""}`
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
    const matchedTagIds = allTags
      .filter((t) => {
        const tn = t.name
          .toLowerCase()
          .normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "");
        if (tn === "cheap eats") return priceRange === 1;
        if (tn === "luxury") return priceRange === 4;
        if (tn.length < 3) return false;
        const escaped = tn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        return new RegExp(`\\b${escaped}\\b`).test(hay);
      })
      .slice(0, 6)
      .map((t) => ({ restaurant_id: inserted.id, tag_id: t.id }));

    if (matchedTagIds.length > 0) {
      await supabase
        .from("restaurant_tags")
        .upsert(matchedTagIds, { onConflict: "restaurant_id,tag_id", ignoreDuplicates: true });
    }
  }

  invalidateCatalogCache();
  revalidatePath("/explore");
  revalidatePath("/map");
  revalidatePath("/admin");

  if (autoApprove) {
    redirect(`/restaurants/${slug}`);
  }

  const { data: submitterProfile } = await supabase
    .from("profiles")
    .select("username, full_name")
    .eq("id", user.id)
    .maybeSingle();

  const submitterLabel =
    submitterProfile?.full_name ||
    (submitterProfile?.username ? `@${submitterProfile.username}` : user.email || "User");

  try {
    await notifyAdminRestaurantSubmission({
      restaurantId: inserted.id,
      name: valid.name,
      slug,
      address: valid.address,
      cuisine: valid.primary_cuisine,
      googleRating: valid.google_rating,
      googleReviewCount: valid.google_review_count,
      photoUrl: effectiveMainPhoto,
      submitterLabel,
      siteUrl: getSiteUrl(),
    });
  } catch {
    // Non-fatal: submission is still safely stored in the pending queue
  }

  return { pending: true };
}

export async function approveRestaurant(restaurantId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") redirect("/");

  await supabase.from("restaurants").update({ is_approved: true }).eq("id", restaurantId);
  invalidateCatalogCache();
  revalidatePath("/admin");
  revalidatePath("/explore");
  revalidatePath("/map");
}

export async function rejectRestaurant(restaurantId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  if (profile?.role !== "admin") redirect("/");

  await supabase.from("restaurants").delete().eq("id", restaurantId);
  invalidateCatalogCache();
  revalidatePath("/admin");
}