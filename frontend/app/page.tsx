import { TransfersScreen } from "@/components/transfers-screen";
import {
  getActiveTransfers,
  getClinic,
  getNearbyClinics,
  getStockAlerts,
} from "@/lib/transfer-data";

export default async function Home() {
  const [clinic, alerts, transfers, nearbyClinics] = await Promise.all([
    getClinic(),
    getStockAlerts(),
    getActiveTransfers(),
    getNearbyClinics(),
  ]);

  return <TransfersScreen {...{ clinic, alerts, transfers, nearbyClinics }} />;
}
