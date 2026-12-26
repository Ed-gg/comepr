"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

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

  const { error } = await supabase.from("restaurants").insert({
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
    main_photo_url: mainPhotoUrl,
    latitude,
    longitude,
    google_rating: googleRating,
    google_review_count: googleReviewCount,
    is_local_business: isLocalBusiness,
    is_approved: isAdmin,
    created_by: user.id,
  });

  if (error) {
    return { error: error.message };
  }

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
  revalidatePath("/admin");
}