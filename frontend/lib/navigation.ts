export const sections = [
  { label: "Transfers", href: "/" },
  { label: "Inventory", href: "/?view=inventory" },
  { label: "Map", href: "/?view=map" },
] as const;

export function getSection(view: string | null) {
  if (view === "inventory") return "Inventory";
  if (view === "map") return "Map";
  return "Transfers";
}
