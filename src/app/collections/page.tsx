import Link from "next/link";
import { redirect } from "next/navigation";
import { FolderHeart, Globe, Lock, Trash2 } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { createCollection, deleteCollection } from "@/app/actions/interactions";

export default async function CollectionsPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const { data: lists } = await supabase
    .from("custom_lists")
    .select("*, items:list_items(count)")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold flex items-center gap-2">
        <FolderHeart className="h-7 w-7 text-brand-500" /> My Collections
      </h1>
      <p className="mt-1 text-sm text-slate-500">
        Create custom lists like &ldquo;Best Burgers in PR&rdquo;, &ldquo;Romantic Spots&rdquo;, or &ldquo;West Coast Road Trip&rdquo;.
      </p>

      {/* Create Form */}
      <form
        action={createCollection}
        className="mt-6 grid grid-cols-1 gap-3 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900"
      >
        <input
          name="title"
          required
          placeholder="Collection title (e.g., Best Coffee Shops)"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <input
          name="description"
          placeholder="Short description (optional)"
          className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
        />
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" name="is_public" />
          <span>Make this collection public (shareable link)</span>
        </label>
        <div className="sm:text-right">
          <button
            type="submit"
            className="rounded-lg bg-brand-500 px-5 py-2 text-sm font-semibold text-white hover:bg-brand-600"
          >
            Create Collection
          </button>
        </div>
      </form>

      {/* Lists Grid */}
      <div className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {(lists ?? []).map((list) => (
          <div
            key={list.id}
            className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
          >
            <div>
              <div className="flex items-start justify-between gap-2">
                <Link
                  href={`/collections/${list.slug}`}
                  className="text-lg font-bold hover:text-brand-500"
                >
                  {list.title}
                </Link>
                <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium dark:bg-slate-800">
                  {list.is_public ? <Globe className="h-3 w-3" /> : <Lock className="h-3 w-3" />}
                  {list.is_public ? "Public" : "Private"}
                </span>
              </div>
              {list.description && (
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{list.description}</p>
              )}
            </div>

            <div className="mt-4 flex items-center justify-between text-xs text-slate-400 pt-3 border-t border-slate-100 dark:border-slate-800">
              <span>{list.items?.[0]?.count ?? 0} restaurants</span>
              <form action={deleteCollection.bind(null, list.id)}>
                <button type="submit" className="inline-flex items-center gap-1 text-red-500 hover:underline">
                  <Trash2 className="h-3.5 w-3.5" /> Delete
                </button>
              </form>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}