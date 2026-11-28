export type Clinic = {
  id: string;
  name: string;
  latitude: number | null;
  longitude: number | null;
  inventoryUpdated: string | null;
};

export type ClinicSession = {
  clinic: Clinic;
};

export type StockAlert =
  | { id: string; medicine: string; kind: "expiry"; packs: number; days: number }
  | { id: string; medicine: string; kind: "shortage"; days: number };

export type Transfer = {
  id: string;
  clinic: string;
  direction: "incoming" | "outgoing";
  medicine: string;
  packs: number;
  status: "Pickup scheduled" | "Offer drafted" | "Request drafted";
};

export async function getClinicSession(): Promise<ClinicSession> {
  return {
    clinic: {
      id: "luanda-demo-clinic",
      name: "Luanda Demo Clinic",
      latitude: -8.8383,
      longitude: 13.2344,
      inventoryUpdated: "Today",
    },
  };
}

export async function getStockAlerts(): Promise<StockAlert[]> {
  return [
    { id: "amoxicillin", medicine: "Amoxicillin", kind: "expiry", packs: 24, days: 12 },
    { id: "ors", medicine: "Oral rehydration salts", kind: "shortage", days: 4 },
  ];
}

export async function getActiveTransfers(): Promise<Transfer[]> {
  return [
    {
      id: "gauze-pickup",
      clinic: "Northside Clinic",
      direction: "outgoing",
      medicine: "Gauze",
      packs: 10,
      status: "Pickup scheduled",
    },
  ];
}

export async function getNearbyClinics(): Promise<string[]> {
  return ["Northside Clinic", "Westside Health Centre"];
}
