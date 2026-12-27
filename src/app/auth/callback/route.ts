import { createServerClient, type CookieOptions } from "@supabase/ssr";
import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { getSiteUrlFromHeaders } from "@/lib/site-url";

const VALID_OTP_TYPES = new Set<EmailOtpType>([
  "signup",
  "invite",
  "magiclink",
  "recovery",
  "email_change",
  "email",
]);

function getSafeNextPath(next: string | null | undefined): string {
  if (!next || !next.startsWith("/") || next.startsWith("//")) {
    return "/";
  }
  return next;
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type");
  const flow = searchParams.get("flow");
  const safeNext = getSafeNextPath(searchParams.get("next"));
  const errorParam = searchParams.get("error");
  const errorDescription = searchParams.get("error_description");

  const origin = getSiteUrlFromHeaders(request.headers);

  if (errorParam || errorDescription) {
    const message = errorDescription || errorParam || "Authentication failed.";
    return NextResponse.redirect(`${origin}/login?error=${encodeURIComponent(message)}`);
  }

  let redirectPath = "/login";
  const pendingCookies: { name: string; value: string; options: CookieOptions }[] = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
          cookiesToSet.forEach((cookie) => {
            request.cookies.set(cookie.name, cookie.value);
            pendingCookies.push(cookie);
          });
        },
      },
    }
  );

  if (tokenHash && type && VALID_OTP_TYPES.has(type as EmailOtpType)) {
    const { error } = await supabase.auth.verifyOtp({
      type: type as EmailOtpType,
      token_hash: tokenHash,
    });

    if (error) {
      redirectPath = `/login?error=${encodeURIComponent(error.message)}`;
    } else {
      await supabase.auth.signOut({ scope: "local" });
      redirectPath = "/login?verified=1";
    }
  } else if (code) {
    const isExplicitVerify = flow === "verify";
    const isExplicitOAuth = flow === "oauth" || searchParams.has("next");

    const { data, error } = await supabase.auth.exchangeCodeForSession(code);

    if (error) {
      // Supabase already verified the email before redirecting here with a code;
      // a missing PKCE verifier just means the link was opened in another browser/app.
      if (!isExplicitOAuth && /code verifier|pkce/i.test(error.message)) {
        redirectPath = "/login?verified=1";
      } else {
        redirectPath = `/login?error=${encodeURIComponent(error.message)}`;
      }
    } else {
      const hasOAuthIdentity = (data.user?.identities ?? []).some(
        (identity) => identity.provider !== "email"
      );
      const isEmailVerification =
        isExplicitVerify || (!isExplicitOAuth && !hasOAuthIdentity);

      if (isEmailVerification) {
        await supabase.auth.signOut({ scope: "local" });
        redirectPath = "/login?verified=1";
      } else {
        redirectPath = safeNext;
      }
    }
  }

  const response = NextResponse.redirect(`${origin}${redirectPath}`);
  pendingCookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });

  return response;
}
