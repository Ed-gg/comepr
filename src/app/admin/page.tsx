import { redirect } from "next/navigation";
import { ShieldCheck, Check, X, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { approveRestaurant, rejectRestaurant } from "@/app/actions/restaurants";

export default async function AdminPage() {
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

  const { data: pending } = await supabase
    .from("restaurants")
    .select("*, municipality:municipalities(name)")
    .eq("is_approved", false)
    .order("created_at", { ascending: false });

  const list = pending ?? [];

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8 space-y-6">
      <div>
        <h1 className="text-3xl font-bold flex items-center gap-2">
          <ShieldCheck className="h-7 w-7 text-amber-500" /> Admin Approval Queue
        </h1>
        <p className="mt-1 text-sm text-slate-500">
          {list.length} pending {list.length === 1 ? "request" : "requests"} waiting for review.
        </p>
      </div>

      {list.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <p className="font-semibold">No pending restaurant requests.</p>
        </div>
      ) : (
        <div className="space-y-4">
          {list.map((r) => (
            <div
              key={r.id}
              className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
            >
              <div>
                <h2 className="text-lg font-bold">{r.name}</h2>
                <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                  <MapPin className="h-3.5 w-3.5 text-brand-500" />
                  {r.municipality?.name} • {r.address}
                </p>
                {r.description && (
                  <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
                    {r.description}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <form action={approveRestaurant.bind(null, r.id)}>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg bg-visited-500 px-3.5 py-2 text-xs font-semibold text-white hover:bg-visited-600"
                  >
                    <Check className="h-4 w-4" /> Approve
                  </button>
                </form>
                <form action={rejectRestaurant.bind(null, r.id)}>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1 rounded-lg border border-red-300 px-3.5 py-2 text-xs font-semibold text-red-500 hover:bg-red-50 dark:border-red-900 dark:hover:bg-red-950/40"
                  >
                    <X className="h-4 w-4" /> Reject
                  </button>
                </form>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}