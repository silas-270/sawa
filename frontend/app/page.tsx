import { Suspense } from "react";
import { TransfersScreen } from "@/components/transfers-screen";
import {
  getActiveTransfers,
  getClinicSession,
  getNearbyClinics,
  getStockAlerts,
} from "@/lib/transfer-data";

export default function Home() {
  return (
    <Suspense fallback={<p className="p-5">Loading Sawa…</p>}>
      <ClinicHome />
    </Suspense>
  );
}

async function ClinicHome() {
  const [session, alerts, transfers, nearbyClinics] = await Promise.all([
    getClinicSession(),
    getStockAlerts(),
    getActiveTransfers(),
    getNearbyClinics(),
  ]);

  return <TransfersScreen demoClinic={session.clinic} {...{ alerts, transfers, nearbyClinics }} />;
}
