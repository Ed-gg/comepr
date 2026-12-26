import Link from "next/link";
import { Check, MapPin } from "lucide-react";
import { createClient } from "@/lib/supabase/server";

export default async function MunicipalitiesPage() {
  const supabase = await createClient();

  const [
    { data: municipalities },
    {
      data: { user },
    },
  ] = await Promise.all([
    supabase.from("municipalities").select("id, name, slug, region").order("name"),
    supabase.auth.getUser(),
  ]);

  const visitedMunicipalityIds = new Set<string>();

  if (user) {
    const { data: visits } = await supabase
      .from("visits")
      .select("restaurant:restaurants(municipality_id)")
      .eq("user_id", user.id);

    for (const v of visits ?? []) {
      const mId = (v.restaurant as unknown as { municipality_id: string | null } | null)
        ?.municipality_id;
      if (mId) visitedMunicipalityIds.add(mId);
    }
  }

  const allTowns = municipalities ?? [];
  const visitedCount = visitedMunicipalityIds.size;
  const pct = allTowns.length > 0 ? Math.round((visitedCount / allTowns.length) * 100) : 0;

  // Group by region
  const regions = new Map<string, typeof allTowns>();
  for (const m of allTowns) {
    const regionName = m.region || "Puerto Rico";
    if (!regions.has(regionName)) regions.set(regionName, []);
    regions.get(regionName)!.push(m);
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:px-8 space-y-8">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold flex items-center gap-2">
              <MapPin className="h-7 w-7 text-brand-500" /> 78-Municipality Tracker
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Eat your way across every town in Puerto Rico.
            </p>
          </div>
          <div className="text-left sm:text-right">
            <p className="text-3xl font-extrabold text-visited-500">
              {visitedCount} <span className="text-base font-medium text-slate-400">/ 78</span>
            </p>
            <p className="text-xs font-semibold text-slate-500">{pct}% completed</p>
          </div>
        </div>

        <div className="mt-4 h-3 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-visited-500 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
      </div>

      {/* Regions Grid */}
      <div className="space-y-8">
        {Array.from(regions.entries()).map(([region, towns]) => {
          const regionVisited = towns.filter((t) => visitedMunicipalityIds.has(t.id)).length;
          return (
            <section key={region}>
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-lg font-bold">{region}</h2>
                <span className="text-xs font-semibold text-slate-500">
                  {regionVisited} / {towns.length} visited
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
                {towns.map((town) => {
                  const isVisited = visitedMunicipalityIds.has(town.id);
                  return (
                    <Link
                      key={town.id}
                      href={`/explore?municipality=${town.id}`}
                      className={`flex items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-sm font-medium transition-colors ${
                        isVisited
                          ? "border-visited-500/40 bg-visited-500/10 text-visited-700 dark:text-visited-400"
                          : "border-slate-200 bg-white text-slate-700 hover:border-brand-400 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
                      }`}
                    >
                      <span className="truncate">{town.name}</span>
                      {isVisited && <Check className="h-4 w-4 shrink-0 text-visited-500" />}
                    </Link>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}