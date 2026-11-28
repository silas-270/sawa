import type { Metadata } from "next";
import { StockCardsPage } from "@/components/stock-cards-page";
import { RequireLogin } from "@/components/require-login";

export const metadata: Metadata = { title: "Stock cards · Sawa" };

export default function Page() {
  return (
    <RequireLogin what="scan your stock cards">
      <StockCardsPage />
    </RequireLogin>
  );
}
