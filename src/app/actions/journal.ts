"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function toggleJournalPrivacy(entryId: string, currentPublic: boolean) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("food_journal_entries")
    .update({ is_public: !currentPublic, updated_at: new Date().toISOString() })
    .eq("id", entryId)
    .eq("user_id", user.id);

  revalidatePath("/journal");
}

export async function deleteJournalEntry(entryId: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  await supabase
    .from("food_journal_entries")
    .delete()
    .eq("id", entryId)
    .eq("user_id", user.id);

  revalidatePath("/journal");
}