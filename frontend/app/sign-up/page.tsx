import type { Metadata } from "next";
import { ClinicSignupForm } from "@/components/clinic-signup-form";

export const metadata: Metadata = { title: "Register your clinic | Sawa" };

export default function SignupPage() {
  return <ClinicSignupForm />;
}
