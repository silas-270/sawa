import type { Metadata } from "next";
import { InventoryPage } from "@/components/inventory-page";
import { RequireLogin } from "@/components/require-login";

export const metadata: Metadata = { title: "Inventory · Sawa" };

export default function Page() {
  return (
    <RequireLogin what="scan your stock cards">
      <InventoryPage />
    </RequireLogin>
  );
}
