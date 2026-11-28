import { Boxes, CirclePlus, PackageOpen } from "lucide-react";
import {
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

const sections = [
  {
    title: "Inventory",
    description: "Track what each clinic has on hand and when it expires.",
    icon: Boxes,
  },
  {
    title: "Medication offers",
    description: "Share surplus stock with clinics that can use it.",
    icon: PackageOpen,
  },
  {
    title: "Medication needs",
    description: "Flag a shortage and request stock from another clinic.",
    icon: CirclePlus,
  },
];

export default function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16 sm:py-24">
      <h1 className="text-5xl font-semibold tracking-tight">Sawa</h1>
      <p className="mt-4 max-w-xl text-lg text-muted-foreground">
        Coordinate medicine transfers between clinics before stock runs out or
        expires.
      </p>
      <div className="mt-10 grid gap-4 sm:grid-cols-3">
        {sections.map(({ title, description, icon: Icon }) => (
          <Card key={title}>
            <CardHeader>
              <Icon aria-hidden="true" className="mb-2 size-5" />
              <CardTitle>{title}</CardTitle>
              <CardDescription>{description}</CardDescription>
            </CardHeader>
          </Card>
        ))}
      </div>
    </main>
  );
}
