"use client";

import { useEffect, useRef, useState } from "react";
import { luanda, type ClinicLocation } from "@/lib/clinic-location";
import { OpenStreetMapPicker } from "./open-street-map-picker";

type GoogleMap = {
  addListener(event: "click", listener: (event: { latLng?: { toJSON(): ClinicLocation } }) => void): { remove(): void };
};

type MapsWindow = Window & {
  google?: {
    maps: {
      Map: new (element: HTMLElement, options: {
        center: ClinicLocation; zoom: number; mapId: string; clickableIcons: boolean;
      }) => GoogleMap;
      marker: {
        AdvancedMarkerElement: new (options: {
          map: GoogleMap; title: string;
        }) => { position: ClinicLocation; map: GoogleMap | null };
      };
    };
  };
  sawaMapsReady?: () => void;
  gm_authFailure?: () => void;
};

const key = process.env.NEXT_PUBLIC_GOOGLE_MAPS_JAVASCRIPT_API_KEY?.trim();

type Maps = NonNullable<MapsWindow["google"]>["maps"];
let mapsLoad: Promise<Maps> | undefined;

function loadGoogleMaps(apiKey: string) {
  // Keep one script per iframe, including across React's development effect replay.
  mapsLoad ??= new Promise<Maps>((resolve, reject) => {
    const mapsWindow = window as MapsWindow;
    const params = new URLSearchParams({
      key: apiKey,
      loading: "async",
      callback: "sawaMapsReady",
      libraries: "marker",
      v: "weekly",
    });

    mapsWindow.sawaMapsReady = () => {
      const maps = mapsWindow.google?.maps;
      if (maps?.Map && maps.marker?.AdvancedMarkerElement) {
        resolve(maps);
      } else {
        reject(new Error("Google Maps libraries were unavailable."));
      }
    };

    const script = document.createElement("script");
    script.src = `https://maps.googleapis.com/maps/api/js?${params}`;
    script.async = true;
    script.referrerPolicy = "strict-origin-when-cross-origin";
    script.onerror = () => reject(new Error("Google Maps failed to load."));
    document.head.append(script);
  });

  return mapsLoad;
}

function reportPin(position: ClinicLocation) {
  window.parent.postMessage({ type: "sawa:clinic-location", position }, window.location.origin);
}

export default function SignupMap() {
  const mapElement = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "unavailable">("loading");

  useEffect(() => {
    if (!key) return;
    const mapsWindow = window as MapsWindow;
    let active = true;
    let cleanup: (() => void) | undefined;
    const showFallback = () => { if (active) setStatus("unavailable"); };
    mapsWindow.gm_authFailure = showFallback;

    loadGoogleMaps(key).then((maps) => {
      if (!active || !mapElement.current) return;

      const map = new maps.Map(mapElement.current, {
        center: luanda,
        zoom: 13,
        mapId: "DEMO_MAP_ID",
        clickableIcons: false,
      });
      const marker = new maps.marker.AdvancedMarkerElement({ map, title: "Clinic location" });

      function placePin(position: ClinicLocation) {
        marker.position = position;
        reportPin(position);
      }

      const click = map.addListener("click", ({ latLng }) => {
        if (latLng) placePin(latLng.toJSON());
      });
      cleanup = () => {
        click.remove();
        marker.map = null;
      };
      setStatus("ready");
    }).catch(showFallback);

    return () => {
      active = false;
      cleanup?.();
      delete mapsWindow.gm_authFailure;
    };
  }, []);

  if (!key || status === "unavailable") {
    return <OpenStreetMapPicker onSelect={reportPin} />;
  }

  return (
    <div className="relative h-dvh">
      <div ref={mapElement} className="size-full" aria-label="Google Maps location picker" />
      {status === "loading" && (
        <p className="absolute left-3 top-3 rounded-md bg-background px-3 py-2 text-sm" role="status">Loading map…</p>
      )}
    </div>
  );
}
