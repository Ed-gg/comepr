import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const name = searchParams.get("name");
  const maxWidth = searchParams.get("maxWidth") || "800";
  const apiKey = process.env.GOOGLE_MAPS_API_KEY;

  if (!apiKey) {
    return NextResponse.json({ error: "Missing GOOGLE_MAPS_API_KEY" }, { status: 500 });
  }

  // Basic validation so this route only proxies Google Places photo resources
  if (!name || !name.startsWith("places/") || !name.includes("/photos/")) {
    return NextResponse.json({ error: "Invalid photo reference" }, { status: 400 });
  }

  try {
    const googleUrl = `https://places.googleapis.com/v1/${name}/media?maxWidthPx=${encodeURIComponent(
      maxWidth
    )}&key=${apiKey}`;

    const res = await fetch(googleUrl, { redirect: "follow" });

    if (!res.ok) {
      return NextResponse.json({ error: "Failed to fetch photo" }, { status: res.status });
    }

    const contentType = res.headers.get("content-type") || "image/jpeg";
    const buffer = await res.arrayBuffer();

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