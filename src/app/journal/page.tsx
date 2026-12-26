import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { JournalClient, type JournalEntryItem } from "@/components/journal/JournalClient";

export default async function JournalPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data } = await supabase
    .from("food_journal_entries")
    .select(
      "id, visit_date, rating, experience, price_paid, companions, private_notes, is_public, restaurant:restaurants(id, name, slug, primary_cuisine, municipality:municipalities(name))"
    )
    .eq("user_id", user.id)
    .order("visit_date", { ascending: false });

  return <JournalClient entries={(data ?? []) as unknown as JournalEntryItem[]} />;
}