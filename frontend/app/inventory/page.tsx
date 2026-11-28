import type { Metadata } from "next";
import { InventoryPage } from "@/components/inventory-page";

export const metadata: Metadata = { title: "Inventory · Sawa" };

export default function Page() {
  return <InventoryPage />;
}
