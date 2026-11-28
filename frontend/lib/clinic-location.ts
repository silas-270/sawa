export type ClinicLocation = { lat: number; lng: number };

export const luanda = { lat: -8.8383, lng: 13.2344 };

export function isClinicLocation(value: unknown): value is ClinicLocation {
  if (typeof value !== "object" || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return typeof lat === "number" && Math.abs(lat) <= 90 &&
    typeof lng === "number" && Math.abs(lng) <= 180;
}
