"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import { X, CheckCircle2, Loader2 } from "lucide-react";
import { submitSiteFeedback } from "@/app/actions/feedback";

interface ReportIssueLinkProps {
  label?: string;
  className?: string;
}

export function ReportIssueLink({
  label = "Report an issue",
  className = "text-[11px] text-slate-400/80 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-300 transition-colors underline-offset-2 hover:underline",
}: ReportIssueLinkProps) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function closeModal() {
    setOpen(false);
    setError(null);
    setSubmitted(false);
  }

  return (
    <>
      <button
        type="button"
        onClick={() => {
          setError(null);
          setSubmitted(false);
          setOpen(true);
        }}
        className={className}
      >
        {label}
      </button>

      {open && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 text-left"
          onClick={closeModal}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-700 dark:bg-slate-900"
          >
            <div className="flex items-center justify-between mb-1">
              <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                Report an Issue or Suggestion
              </h2>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Close modal"
                className="rounded-lg p-1 text-slate-400 hover:text-slate-700 dark:hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <p className="mb-4 text-xs text-slate-500 dark:text-slate-400">
              Spotted a bug, wrong info, or have an idea? Send it straight to the ComePR admin.
            </p>

            {submitted ? (
              <div className="space-y-4">
                <div className="flex items-start gap-2.5 rounded-xl bg-emerald-50 p-3.5 text-sm text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300">
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-semibold">Thanks for letting us know!</p>
                    <p className="text-xs opacity-90 mt-0.5">
                      Your report has been sent and we&apos;ll look into it soon.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={closeModal}
                  className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600"
                >
                  Done
                </button>
              </div>
            ) : (
              <form
                action={async (fd) => {
                  setSubmitting(true);
                  setError(null);
                  const res = await submitSiteFeedback(fd);
                  setSubmitting(false);
                  if (res?.error) {
                    setError(res.error);
                  } else {
                    setSubmitted(true);
                  }
                }}
                className="space-y-3"
              >
                <input type="hidden" name="page_url" value={pathname || "/"} />

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Category
                  </label>
                  <select
                    name="category"
                    defaultValue="bug"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  >
                    <option value="bug">Bug / Something broken</option>
                    <option value="wrong_data">Wrong info on site</option>
                    <option value="feature_request">Feature request / Idea</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    What happened?
                  </label>
                  <textarea
                    name="message"
                    required
                    minLength={5}
                    maxLength={2000}
                    rows={4}
                    placeholder="Describe the bug, page, or suggestion..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                    Email (optional, if you&apos;d like a reply)
                  </label>
                  <input
                    type="email"
                    name="contact_email"
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
                  />
                </div>

                <p className="text-[11px] text-slate-400">
                  Page attached: <code className="font-mono">{pathname || "/"}</code>
                </p>

                {error && (
                  <p className="rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700 dark:bg-red-950/50 dark:text-red-300">
                    {error}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 disabled:opacity-60"
                >
                  {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{submitting ? "Sending..." : "Send Report"}</span>
                </button>
              </form>
            )}
          </div>
        </div>
      )}
    </>
  );
}
