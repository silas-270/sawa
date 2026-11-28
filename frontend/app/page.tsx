import { TransfersScreen } from "@/components/transfers-screen";
import {
  getActiveTransfers,
  getClinicSession,
  getNearbyClinics,
  getStockAlerts,
} from "@/lib/transfer-data";

export default async function Home() {
  const [session, alerts, transfers, nearbyClinics] = await Promise.all([
    getClinicSession(),
    getStockAlerts(),
    getActiveTransfers(),
    getNearbyClinics(),
  ]);

  return <TransfersScreen clinic={session.clinic} {...{ alerts, transfers, nearbyClinics }} />;
}
