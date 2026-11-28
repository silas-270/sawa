"use client";

import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { createSawaApi } from "@/lib/sawa/api";
import { getSawaBrowserClient } from "@/lib/sawa/browser";
import type { Clinic } from "@/lib/transfer-data";

const ClinicSessionContext = createContext<{ clinic: Clinic | null; ready: boolean }>({
  clinic: null,
  ready: false,
});

export function useClinicSession() {
  return useContext(ClinicSessionContext);
}

export function ClinicSessionProvider({ children }: { children: ReactNode }) {
  const [userId, setUserId] = useState<string | null>();
  const [facility, setFacility] = useState<{ userId: string; clinic: Clinic | null }>();

  useEffect(() => {
    const { data: { subscription } } = getSawaBrowserClient().auth.onAuthStateChange(
      (_event, session) => setUserId(session?.user.id ?? null),
    );
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (!userId) return;
    let active = true;

    async function loadFacility(id: string) {
      try {
        const result = await createSawaApi(getSawaBrowserClient()).getMyFacility();
        if (!active || result.id !== id) return;
        setFacility({
          userId: id,
          clinic: {
            id: result.id,
            name: result.name,
            latitude: result.lat,
            longitude: result.lng,
            inventoryUpdated: null,
          },
        });
      } catch {
        if (active) setFacility({ userId: id, clinic: null });
      }
    }

    void loadFacility(userId);
    return () => { active = false; };
  }, [userId]);

  const current = userId && facility?.userId === userId ? facility : undefined;
  const ready = userId === null || current !== undefined;
  return (
    <ClinicSessionContext.Provider value={{ clinic: current?.clinic ?? null, ready }}>
      {children}
    </ClinicSessionContext.Provider>
  );
}
