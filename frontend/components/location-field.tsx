"use client";

import { useEffect, useRef, useState } from "react";
import { CrosshairIcon, MapPinIcon } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { isClinicLocation, type ClinicLocation } from "@/lib/clinic-location";

function mapSrc(pin: ClinicLocation | null) {
  return pin ? `/sign-up/map?lat=${pin.lat}&lng=${pin.lng}` : "/sign-up/map";
}

function formatPin({ lat, lng }: ClinicLocation) {
  return `${Math.abs(lat).toFixed(4)}° ${lat < 0 ? "S" : "N"}, ${Math.abs(lng).toFixed(4)}° ${lng < 0 ? "W" : "E"}`;
}

/**
 * Clinic location as a map pin. Shows a short summary + button; the map
 * (/sign-up/map in an iframe – Google Maps or OpenStreetMap) only opens in a modal.
 */
export function LocationField({
  value,
  onChange,
  required,
}: {
  value: ClinicLocation | null;
  onChange: (pin: ClinicLocation) => void;
  required?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<ClinicLocation | null>(value);
  // Changing the iframe src re-centres the map (e.g. after "Use my current location").
  const [src, setSrc] = useState(() => mapSrc(value));
  const [locError, setLocError] = useState("");
  const frame = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!open) return;
    function receivePin(event: MessageEvent) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type !== "sawa:clinic-location" || !isClinicLocation(event.data.position)) return;
      setDraft(event.data.position);
    }
    window.addEventListener("message", receivePin);
    return () => window.removeEventListener("message", receivePin);
  }, [open]);

  function openPicker() {
    setDraft(value);
    setSrc(mapSrc(value));
    setLocError("");
    setOpen(true);
  }

  function useMyLocation() {
    if (!navigator.geolocation) return setLocError("Your browser can't share its location.");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const pin = { lat: pos.coords.latitude, lng: pos.coords.longitude };
        setDraft(pin);
        setSrc(mapSrc(pin));
        setLocError("");
      },
      () => setLocError("Location not available – tap the map instead."),
    );
  }

  function confirm() {
    if (draft) onChange(draft);
    setOpen(false);
  }

  return (
    <div className="flex flex-wrap items-center gap-3">
      <p className="flex items-center gap-2 text-sm" aria-live="polite">
        <MapPinIcon weight="duotone" aria-hidden="true" className={value ? "size-4 text-emerald-700" : "size-4 text-muted-foreground"} />
        {value ? (
          <span>
            Pin set <span className="text-muted-foreground">({formatPin(value)})</span>
          </span>
        ) : (
          <span className="text-muted-foreground">No location yet{required ? " – required" : ""}</span>
        )}
      </p>
      <Button type="button" variant="outline" onClick={openPicker}>
        {value ? "Change on map" : "Set on map"}
      </Button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Clinic location</DialogTitle>
            <DialogDescription>Tap the map where your clinic is.</DialogDescription>
          </DialogHeader>
          <div className="relative h-[60vh] min-h-72 overflow-hidden rounded-lg border">
            {open && (
              <iframe
                key={src}
                ref={frame}
                src={src}
                title="Choose your clinic location on the map"
                className="absolute inset-0 block size-full border-0"
                referrerPolicy="strict-origin-when-cross-origin"
              />
            )}
          </div>
          {locError && <p className="text-sm text-destructive" role="alert">{locError}</p>}
          <DialogFooter className="sm:justify-between">
            <Button type="button" variant="ghost" onClick={useMyLocation}>
              <CrosshairIcon weight="duotone" aria-hidden="true" /> Use my current location
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="button" disabled={!draft} onClick={confirm} className="bg-emerald-800 text-white hover:bg-emerald-900">
                Use this location
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
