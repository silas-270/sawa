"use client";

import { useState } from "react";
import { isClinicLocation, type ClinicLocation } from "@/lib/clinic-location";
import { OpenStreetMapPicker } from "./open-street-map-picker";

/** Existing pin passed by the parent as ?lat=&lng= (null = no pin yet). */
function initialPin(): ClinicLocation | null {
  const params = new URLSearchParams(window.location.search);
  const pin = { lat: Number(params.get("lat")), lng: Number(params.get("lng")) };
  return params.has("lat") && params.has("lng") && isClinicLocation(pin) ? pin : null;
}

function reportPin(position: ClinicLocation) {
  window.parent.postMessage({ type: "sawa:clinic-location", position }, window.location.origin);
}

/** Map picker inside the LocationField modal (iframe): OpenStreetMap via Leaflet. */
export default function SignupMap() {
  const [initial] = useState(() => (typeof window === "undefined" ? null : initialPin()));
  return <OpenStreetMapPicker initial={initial} onSelect={reportPin} />;
}
