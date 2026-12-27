import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

const PHOTO_BUCKET = "restaurant-photos";
const CACHE_PREFIX = "places-cache";

const ALLOWED_WIDTHS = [400, 800, 1200] as const;

function normalizeMaxWidth(raw: string | null): number {
  const parsed = Number.parseInt(raw ?? "800", 10);
  if (!Number.isFinite(parsed) || parsed <= 0) return 800;
  for (const w of ALLOWED_WIDTHS) {
    if (parsed <= w) return w;
  }
  return ALLOWED_WIDTHS[ALLOWED_WIDTHS.length - 1];
}

function getCacheObjectPath(photoName: string, maxWidth: number): string {
  const hash = crypto
    .createHash("sha256")
    .update(`${photoName}:${maxWidth}`)
    .digest("hex");
  return `${CACHE_PREFIX}/${hash}`;
}

function buildPublicUrl(supabaseUrl: string, objectPath: string): string {
  const base = supabaseUrl.replace(/\/$/, "");
  return `${base}/storage/v1/object/public/${PHOTO_BUCKET}/${objectPath}`;
}

function redirectToCached(url: string) {
  return NextResponse.redirect(url, {
    status: 302,
    headers: {
      "Cache-Control": "public, max-age=86400, s-maxage=2592000, stale-while-revalidate=604800",
    },
  });
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name");
  const maxWidth = normalizeMaxWidth(searchParams.get("maxWidth"));
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  // Basic validation so this route only proxies Google Places photo resources
  if (!name || !name.startsWith("places/") || !name.includes("/photos/")) {
    return NextResponse.json({ error: "Invalid photo reference" }, { status: 400 });
  }

  const objectPath = getCacheObjectPath(name, maxWidth);
  const publicCacheUrl = supabaseUrl ? buildPublicUrl(supabaseUrl, objectPath) : null;

  // 1. Check Supabase Storage cache first so we never re-hit Google Places API
  if (publicCacheUrl) {
    try {
      const headRes = await fetch(publicCacheUrl, { method: "HEAD" });
      if (headRes.ok) {
        return redirectToCached(publicCacheUrl);
      }
    } catch {
      // Cache check failed; fall through to fetch from Google
    }
  }

  const apiKey = process.env.GOOGLE_MAPS_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: "Missing GOOGLE_MAPS_API_KEY" }, { status: 500 });
  }

  // 2. Cache miss: fetch from Google Places API once, store in Supabase Storage, then serve
  try {
    const googleUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${maxWidth}&key=${apiKey}`;
    const res = await fetch(googleUrl, { redirect: "follow" });

    if (!res.ok) {
      return NextResponse.json({ error: "Failed to fetch photo" }, { status: res.status });
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const buffer = await res.arrayBuffer();

    const admin = createAdminClient();
    if (admin && publicCacheUrl) {
      const { error: uploadError } = await admin.storage
        .from(PHOTO_BUCKET)
        .upload(objectPath, buffer, {
          contentType,
          cacheControl: "31536000",
          upsert: true,
        });

      if (!uploadError) {
        return redirectToCached(publicCacheUrl);
      }
    }

    // Fallback if storage upload fails: still return the image with long cache headers
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch {
    return NextResponse.json({ error: "Error loading photo" }, { status: 500 });
  }
}
