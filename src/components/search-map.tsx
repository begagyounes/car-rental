"use client";

import "maplibre-gl/dist/maplibre-gl.css";
import type { Map as MapView } from "maplibre-gl";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { en } from "@/content/en";
import { mapStyleUrl } from "@/lib/env";
import { RADII, searchHref, type SearchQuery } from "@/lib/search";

export type MapBranch = {
  name: string;
  lat: number;
  lng: number;
  cars: { name: string; price: string; href: string }[];
};

// Names come from agencies, so they are only ever added as text, never as HTML.
function popupContent(branch: MapBranch): HTMLElement {
  const box = document.createElement("div");
  box.style.color = "black";
  const title = document.createElement("strong");
  title.textContent = branch.name;
  const list = document.createElement("ul");
  for (const car of branch.cars) {
    const link = document.createElement("a");
    link.href = car.href;
    link.textContent = `${car.name}: ${car.price}`;
    link.style.textDecoration = "underline";
    const item = document.createElement("li");
    item.append(link);
    list.append(item);
  }
  box.append(title, list);
  return box;
}

// Give this a new key when the search changes; it draws once.
export function SearchMap({
  center,
  branches,
  query,
}: {
  center: { lat: number; lng: number };
  branches: MapBranch[];
  query: SearchQuery;
}) {
  const box = useRef<HTMLDivElement>(null);
  const view = useRef<MapView | null>(null);
  const router = useRouter();
  const [state, setState] = useState<"loading" | "ready" | "failed">("loading");
  const failed = state === "failed";

  useEffect(() => {
    let stopped = false;
    import("maplibre-gl")
      .then(({ Map, Marker, NavigationControl, Popup, LngLatBounds, setWorkerUrl }) => {
        if (stopped || !box.current) return;
        // The library looks for its worker beside itself, which bundling breaks.
        setWorkerUrl(
          new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href,
        );
        const map = new Map({
          container: box.current,
          style: mapStyleUrl,
          center: [center.lng, center.lat],
          zoom: 10,
        });
        view.current = map;
        map.on("load", () => setState("ready"));
        // One missing tile later on is not worth a message.
        map.on("error", () => setState((now) => (now === "ready" ? now : "failed")));
        map.addControl(new NavigationControl({ showCompass: false }));

        const bounds = new LngLatBounds();
        for (const branch of branches) {
          const marker = new Marker()
            .setLngLat([branch.lng, branch.lat])
            .setPopup(new Popup().setDOMContent(popupContent(branch)))
            .addTo(map);
          marker.getElement().setAttribute("aria-label", branch.name);
          bounds.extend([branch.lng, branch.lat]);
        }
        if (branches.length > 0) map.fitBounds(bounds, { padding: 60, maxZoom: 13, animate: false });
      })
      .catch((error) => {
        console.error("Map failed:", error);
        if (!stopped) setState("failed");
      });
    return () => {
      stopped = true;
      view.current?.remove();
      view.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- redrawn through its key
  }, []);

  function searchHere() {
    const map = view.current;
    if (!map) return;
    const middle = map.getCenter().wrap();
    const km = middle.distanceTo(map.getBounds().getNorthEast()) / 1000;
    const radius = RADII.find((option) => option >= km) ?? RADII[RADII.length - 1];
    const point = { lat: +middle.lat.toFixed(3), lng: +middle.lng.toFixed(3) };
    router.push(searchHref(query, { place: "", point, radius, currency: "" }));
  }

  return (
    <div data-testid="map" data-state={state} className="flex flex-col gap-2">
      {failed && <p role="status">{en.map.failed}</p>}
      <div ref={box} className={`h-96 w-full rounded border border-gray-300 ${failed ? "hidden" : ""}`} />
      {!failed && (
        <button type="button" onClick={searchHere} className="self-start underline">
          {en.map.searchHere}
        </button>
      )}
    </div>
  );
}
