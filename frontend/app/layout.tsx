import type { Metadata } from "next";
import { SawaShell } from "@/components/sawa-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sawa",
  description: "Medicine redistribution for clinics.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-dvh flex-col"><SawaShell>{children}</SawaShell></body>
    </html>
  );
}
