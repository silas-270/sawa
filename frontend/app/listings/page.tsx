import type { Metadata } from "next";
import { ListingsPage } from "@/components/listings/listings-page";

export const metadata: Metadata = { title: "My listings · Sawa" };

export default function Page() {
  return <ListingsPage />;
}
