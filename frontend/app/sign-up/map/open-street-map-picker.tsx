"use client";

import { useEffect, useRef } from "react";
import type { LatLng, Map, Marker } from "leaflet";
import { kampala, type ClinicLocation } from "@/lib/clinic-location";
import "leaflet/dist/leaflet.css";

export function OpenStreetMapPicker({
  initial,
  onSelect,
}: {
  initial?: ClinicLocation | null;
  onSelect: (point: ClinicLocation) => void;
}) {
  const container = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let disposed = false;
    let map: Map | undefined;

    async function initialize() {
      const leaflet = await import("leaflet");
      if (disposed || !container.current) return;

      const picker = leaflet.map(container.current, { minZoom: 2 }).setView(initial ?? kampala, initial ? 16 : 13);
      map = picker;
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(picker);

      let marker: Marker | undefined;
      const icon = leaflet.divIcon({
        className: "bg-transparent",
        html: '<span class="block size-6 -rotate-45 rounded-[50%_50%_50%_0] border-2 border-white bg-(--brand) shadow-sm"></span>',
        iconSize: [24, 24],
        iconAnchor: [12, 27],
      });

      function placePin(position: LatLng) {
        const { lat, lng } = position.wrap();
        if (marker) {
          marker.setLatLng(position);
        } else {
          marker = leaflet.marker(position, {
            icon,
            title: "Clinic location",
            interactive: false,
            keyboard: false,
          }).addTo(picker);
        }
        onSelect({ lat, lng });
      }

      if (initial) {
        marker = leaflet.marker(initial, { icon, title: "Clinic location", interactive: false, keyboard: false }).addTo(picker);
      }
      picker.on("click", ({ latlng }) => placePin(latlng));
    }

    void initialize();
    return () => {
      disposed = true;
      map?.remove();
    };
  }, [initial, onSelect]);

  return (
    <div className="relative isolate h-dvh">
      <div ref={container} className="size-full" aria-label="OpenStreetMap location picker" />
    </div>
  );
}
