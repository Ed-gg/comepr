"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { invalidateCatalogCache } from "@/lib/restaurants-server";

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

  if (!name || !municipalityId || !address) {
    return { error: "Name, municipality, and address are required." };
  }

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
          .filter((u): u is string => typeof u === "string" && u.trim().length > 0)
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
      name,
      slug,
      municipality_id: municipalityId,
      address,
      primary_cuisine: primaryCuisine,
      description,
      price_range: priceRange,
      phone,
      website,
      google_maps_url: googleMapsUrl,
      google_place_id: googlePlaceId,
      main_photo_url: effectiveMainPhoto,
      latitude,
      longitude,
      google_rating: googleRating,
      google_review_count: googleReviewCount,
      is_local_business: isLocalBusiness,
      is_approved: isAdmin,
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

  if (isAdmin) {
    redirect(`/restaurants/${slug}`);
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