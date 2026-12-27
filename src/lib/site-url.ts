export function getSiteUrlFromHeaders(headerList: Headers): string {
  const origin = headerList.get("origin")?.trim();
  if (origin && origin !== "null") {
    return origin.replace(/\/$/, "");
  }

  const forwardedHost = headerList.get("x-forwarded-host")?.split(",")[0]?.trim();
  const host = forwardedHost || headerList.get("host")?.split(",")[0]?.trim();
  if (host) {
    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const forwardedProto = headerList.get("x-forwarded-proto")?.split(",")[0]?.trim();
    const proto = forwardedProto || (isLocal ? "http" : "https");
    return `${proto}://${host}`.replace(/\/$/, "");
  }

  return (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");
}

export function getSiteUrl(): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  const isLocalConfigured =
    configured &&
    (configured.includes("localhost") || configured.includes("127.0.0.1"));

  if (configured && !(process.env.NODE_ENV === "production" && isLocalConfigured)) {
    return configured.replace(/\/$/, "");
  }

  const vercelProd = process.env.VERCEL_PROJECT_PRODUCTION_URL?.trim();
  if (vercelProd) {
    return `https://${vercelProd.replace(/^https?:\/\//, "")}`.replace(/\/$/, "");
  }

  const vercelUrl = process.env.VERCEL_URL?.trim();
  if (vercelUrl) {
    return `https://${vercelUrl.replace(/^https?:\/\//, "")}`.replace(/\/$/, "");
  }

  if (process.env.NODE_ENV === "production") {
    return "https://comepr.vercel.app";
  }

  return (configured || "http://localhost:3000").replace(/\/$/, "");
}
