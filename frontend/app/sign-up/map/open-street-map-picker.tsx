"use client";

import { useEffect, useRef } from "react";
import { MapPinIcon } from "@phosphor-icons/react";
import type { LatLng, Map, Marker } from "leaflet";
import { luanda, type ClinicLocation } from "@/lib/clinic-location";
import "leaflet/dist/leaflet.css";

export function OpenStreetMapPicker({
  initial,
  onSelect,
}: {
  initial?: ClinicLocation | null;
  onSelect: (point: ClinicLocation) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const pin = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    let disposed = false;
    let map: Map | undefined;

    async function initialize() {
      const leaflet = await import("leaflet");
      if (disposed || !container.current || !pin.current) return;

      const picker = leaflet.map(container.current, { minZoom: 2 }).setView(initial ?? luanda, initial ? 16 : 13);
      map = picker;
      leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        maxZoom: 19,
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
      }).addTo(picker);

      let marker: Marker | undefined;
      const icon = leaflet.divIcon({
        className: "bg-transparent",
        html: pin.current.cloneNode(true) as HTMLSpanElement,
        iconSize: [28, 28],
        iconAnchor: [14, 27],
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
      <div hidden>
        <span ref={pin} className="block text-emerald-800">
          <MapPinIcon weight="duotone" aria-hidden="true" size={28} className="drop-shadow-sm" />
        </span>
      </div>
    </div>
  );
}
