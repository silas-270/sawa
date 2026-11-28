export type ClinicLocation = { lat: number; lng: number };

/** Default map centre (demo region: Kampala, Uganda). */
export const kampala = { lat: 0.3476, lng: 32.5825 };

export function isClinicLocation(value: unknown): value is ClinicLocation {
  if (typeof value !== "object" || value === null) return false;
  const { lat, lng } = value as Record<string, unknown>;
  return typeof lat === "number" && Math.abs(lat) <= 90 &&
    typeof lng === "number" && Math.abs(lng) <= 180;
}
