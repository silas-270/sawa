import { Rubik } from "next/font/google";
import { Landing } from "@/components/landing/landing";

// Landing-only typeface: Rubik.
const rubik = Rubik({ subsets: ["latin", "latin-ext"] });

export default function Page() {
  return (
    <div className={rubik.className}>
      <Landing />
    </div>
  );
}
