import type { Metadata } from "next";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: "Sawa",
  description: "Clinics share surplus medicines before they expire.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="flex min-h-dvh flex-col bg-emerald-50/40 text-foreground">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
