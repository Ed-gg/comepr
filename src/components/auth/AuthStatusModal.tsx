"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, MailCheck, X } from "lucide-react";

const AUTH_CHANNEL_NAME = "comepr-auth";
const VERIFIED_STORAGE_KEY = "comepr-email-verified";

type AuthStatusModalProps =
  | {
      variant: "verify-email";
      email?: string;
    }
  | {
      variant: "email-verified";
      email?: never;
    };

export function AuthStatusModal({ variant, email }: AuthStatusModalProps) {
  const [isOpen, setIsOpen] = useState(true);
  const router = useRouter();

  const handleClose = () => {
    setIsOpen(false);
    const cleanPath = variant === "verify-email" ? "/register" : "/login";
    router.replace(cleanPath, { scroll: false });
  };

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        const cleanPath = variant === "verify-email" ? "/register" : "/login";
        router.replace(cleanPath, { scroll: false });
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, router, variant]);

  useEffect(() => {
    if (variant === "verify-email") {
      const goToVerifiedLogin = () => {
        router.replace("/login?verified=1");
      };

      const onStorage = (event: StorageEvent) => {
        if (event.key === VERIFIED_STORAGE_KEY && event.newValue) {
          goToVerifiedLogin();
        }
      };
      window.addEventListener("storage", onStorage);

      let channel: BroadcastChannel | null = null;
      if (typeof BroadcastChannel !== "undefined") {
        channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
        channel.onmessage = (event) => {
          if (event.data?.type === "email-verified") {
            goToVerifiedLogin();
          }
        };
      }

      return () => {
        window.removeEventListener("storage", onStorage);
        channel?.close();
      };
    }

    if (typeof BroadcastChannel !== "undefined") {
      const channel = new BroadcastChannel(AUTH_CHANNEL_NAME);
      channel.postMessage({ type: "email-verified", ts: Date.now() });
      channel.close();
    }

    try {
      localStorage.setItem(VERIFIED_STORAGE_KEY, String(Date.now()));
      localStorage.removeItem(VERIFIED_STORAGE_KEY);
    } catch {
      // Ignore storage errors (e.g. restricted browsing contexts)
    }
  }, [router, variant]);

  if (!isOpen) return null;

  const isVerifyEmail = variant === "verify-email";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
      onClick={handleClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-status-modal-title"
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-2xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close popup"
          className="absolute right-3.5 top-3.5 rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>

        <div
          className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
            isVerifyEmail
              ? "bg-brand-100 text-brand-500 dark:bg-brand-950/60 dark:text-brand-400"
              : "bg-visited-50 text-visited-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          }`}
        >
          {isVerifyEmail ? (
            <MailCheck className="h-7 w-7" />
          ) : (
            <CheckCircle2 className="h-7 w-7" />
          )}
        </div>

        <h2
          id="auth-status-modal-title"
          className="mt-4 text-xl font-bold text-slate-900 dark:text-white"
        >
          {isVerifyEmail ? "Verify your email" : "Email verified!"}
        </h2>

        {isVerifyEmail ? (
          <>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              We sent a verification link to{" "}
              {email ? (
                <span className="font-semibold text-slate-900 dark:text-white">{email}</span>
              ) : (
                "your email address"
              )}
              . Open your email and click the verify button to activate your account.
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Don&apos;t see it? Check your spam or junk folder.
            </p>
            <div className="mt-6 flex flex-col gap-2">
              <Link
                href="/login"
                className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
              >
                Go to Log in
              </Link>
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-lg border border-slate-200 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                Close
              </button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">
              Your email has been confirmed. You&apos;re ready to log in to your ComePR account.
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              You can close this tab or continue logging in right here.
            </p>
            <div className="mt-6">
              <button
                type="button"
                onClick={handleClose}
                className="w-full rounded-lg bg-brand-500 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-brand-600"
              >
                Continue to Log in
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
