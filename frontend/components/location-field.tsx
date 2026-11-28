"use client";

import { useEffect, useRef, useState } from "react";
import { Crosshair, MapPin } from "@phosphor-icons/react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { StaticMap } from "@/components/static-map";
import { primary, secondary } from "@/components/listing-ui";
import { isClinicLocation, type ClinicLocation } from "@/lib/clinic-location";

function mapSrc(pin: ClinicLocation | null) {
  return pin ? `/sign-up/map?lat=${pin.lat}&lng=${pin.lng}` : "/sign-up/map";
}

/**
 * Clinic location as a map pin. Shows a static map preview + button; the map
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
    <div>
      {value ? (
        <div className="relative">
          <StaticMap location={value} />
          <Button type="button" variant="outline" onClick={openPicker} className={`absolute top-2 right-2 shadow-sm ${secondary}`}>
            <MapPin weight="duotone" aria-hidden="true" /> Move pin
          </Button>
        </div>
      ) : (
        <div className="grid h-40 place-content-center justify-items-center gap-2 rounded-lg border-2 border-dashed bg-(--paper) text-sm text-muted-foreground">
          <span>No location yet{required ? " – required" : ""}</span>
          <Button type="button" variant="outline" onClick={openPicker} className={secondary}>
            <MapPin weight="duotone" aria-hidden="true" /> Set on map
          </Button>
        </div>
      )}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-3xl">
          <DialogHeader>
            <DialogTitle>Clinic location</DialogTitle>
            <DialogDescription>Tap the map where your clinic is.</DialogDescription>
          </DialogHeader>
          <div className="relative h-[60vh] min-h-72 overflow-hidden rounded-lg border-2">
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
              <Crosshair weight="duotone" aria-hidden="true" /> Use my current location
            </Button>
            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button type="button" variant="outline" className={secondary} onClick={() => setOpen(false)}>Cancel</Button>
              <Button type="button" disabled={!draft} onClick={confirm} className={primary}>
                Use this location
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
