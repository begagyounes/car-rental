"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { en } from "@/content/en";
import { searchHref, type SearchQuery } from "@/lib/search";

export function NearMe({ query }: { query: SearchQuery }) {
  const router = useRouter();
  const [state, setState] = useState<"idle" | "locating" | "failed">("idle");

  function locate() {
    if (!navigator.geolocation) return setState("failed");
    setState("locating");
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setState("idle");
        // About 1 km is close enough, and does not put an exact home in the address.
        const point = { lat: +coords.latitude.toFixed(2), lng: +coords.longitude.toFixed(2) };
        router.push(searchHref(query, { place: "", point, currency: "" }));
      },
      () => setState("failed"),
      { timeout: 10_000, maximumAge: 600_000 },
    );
  }

  return (
    <div>
      <button type="button" onClick={locate} className="underline">
        {en.search.nearMe}
      </button>
      <p role="status">
        {state === "locating" && en.search.locating}
        {state === "failed" && en.search.locationFailed}
      </p>
    </div>
  );
}
