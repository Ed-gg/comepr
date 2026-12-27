import Link from "next/link";
import { signUp } from "@/app/actions/auth";
import { ComePRLogo } from "@/components/brand/ComePRLogo";
import { AuthStatusModal } from "@/components/auth/AuthStatusModal";
import { GoogleSignInButton } from "@/components/auth/GoogleSignInButton";

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; verify?: string; email?: string; next?: string }>;
}) {
  const params = await searchParams;
  const safeNext =
    params.next && params.next.startsWith("/") && !params.next.startsWith("//")
      ? params.next
      : "/";
  const loginHref =
    safeNext !== "/"
      ? `/login?next=${encodeURIComponent(safeNext)}`
      : "/login";

  return (
    <div className="mx-auto flex min-h-[75vh] max-w-md flex-col justify-center px-4 py-12">
      {params.verify === "1" && (
        <AuthStatusModal variant="verify-email" email={params.email} />
      )}
      <div className="rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 flex flex-col items-center text-center">
          <ComePRLogo />
          <h1 className="mt-4 text-2xl font-bold">Join ComePR</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Start tracking restaurants across all 78 municipalities of Puerto Rico.
          </p>
        </div>

        {params.error && (
          <div className="mb-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300">
            {params.error}
          </div>
        )}

        <GoogleSignInButton label="Sign up with Google" next={safeNext} />

        <div className="relative my-5">
          <div className="absolute inset-0 flex items-center" aria-hidden="true">
            <div className="w-full border-t border-slate-200 dark:border-slate-800" />
          </div>
          <div className="relative flex justify-center text-xs uppercase tracking-wider">
            <span className="bg-white px-2.5 text-slate-400 dark:bg-slate-900 dark:text-slate-500">
              or
            </span>
          </div>
        </div>

        <form action={signUp} className="space-y-4">
          <div>
            <label className="block text-sm font-medium mb-1">Full Name</label>
            <input
              name="full_name"
              type="text"
              required
              placeholder="Your name"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Username</label>
            <input
              name="username"
              type="text"
              required
              minLength={3}
              placeholder="boricuafoodie"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Email</label>
            <input
              name="email"
              type="email"
              required
              placeholder="you@example.com"
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div>
            <label className="block text-sm font-medium mb-1">Password</label>
            <input
              name="password"
              type="password"
              required
              minLength={6}
              className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm focus:border-brand-500 focus:outline-none dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white hover:bg-brand-600 transition-colors"
          >
            Create Account
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
          Already have an account?{" "}
          <Link href={loginHref} className="font-semibold text-brand-500 hover:underline">
            Log in
          </Link>
        </p>
      </div>
    </div>
  );
}