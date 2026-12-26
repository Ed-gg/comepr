import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { AddRestaurantClient } from "@/components/restaurants/AddRestaurantClient";
import type { Municipality } from "@/types/database";

export default async function AddRestaurantPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const [{ data: municipalities }, { data: profile }] = await Promise.all([
    supabase
      .from("municipalities")
      .select("id, name, slug, region, latitude, longitude")
      .order("name"),
    supabase.from("profiles").select("role").eq("id", user.id).maybeSingle(),
  ]);

  return (
    <AddRestaurantClient
      municipalities={(municipalities ?? []) as Municipality[]}
      isAdmin={profile?.role === "admin"}
    />
  );
}