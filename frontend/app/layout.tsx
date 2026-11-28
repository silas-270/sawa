import type { Metadata } from "next";
import { Rubik } from "next/font/google";
import { AppShell } from "@/components/app-shell";
import "./globals.css";

const rubik = Rubik({ subsets: ["latin", "latin-ext"], variable: "--font-rubik" });

export const metadata: Metadata = {
  title: "Sawa",
  description: "Clinics share surplus medicines before they expire.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${rubik.variable} h-full antialiased`}>
      <body className="flex min-h-dvh flex-col bg-background text-foreground">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
