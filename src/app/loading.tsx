export default function Loading() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 animate-pulse space-y-6">
      <div className="h-9 w-64 rounded-xl bg-slate-200 dark:bg-slate-800" />
      <div className="h-24 w-full rounded-2xl bg-slate-200 dark:bg-slate-800" />
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
            <div className="aspect-[16/10] bg-slate-200 dark:bg-slate-800" />
            <div className="p-4 space-y-2.5">
              <div className="h-5 w-2/3 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="h-3.5 w-1/3 rounded bg-slate-200 dark:bg-slate-800" />
              <div className="flex gap-1.5 pt-1">
                <div className="h-5 w-14 rounded-full bg-slate-200 dark:bg-slate-800" />
                <div className="h-5 w-16 rounded-full bg-slate-200 dark:bg-slate-800" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
