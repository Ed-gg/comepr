"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Navigation } from "lucide-react";

export function BestPlacesNearMeButton() {
  const router = useRouter();
  const [locating, setLocating] = useState(false);

  function handleClick() {
    const baseHref = "/explore?q=best%20places%20near%20me";

    if (typeof navigator === "undefined" || !navigator.geolocation) {
      router.push(baseHref);
      return;
    }

    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const lat = pos.coords.latitude.toFixed(5);
        const lng = pos.coords.longitude.toFixed(5);
        router.push(`${baseHref}&lat=${lat}&lng=${lng}`);
      },
      () => {
        router.push(baseHref);
      },
      { timeout: 4000 }
    );
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={locating}
      className="inline-flex items-center gap-1.5 rounded-lg bg-brand-500 px-4 py-2 font-semibold text-white shadow-sm transition-colors hover:bg-brand-600 disabled:opacity-75"
    >
      {locating ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Navigation className="h-4 w-4" />
      )}
      {locating ? "Finding location..." : "Best places near me"}
    </button>
  );
}
