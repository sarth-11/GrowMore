"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/store/authStore";

/**
 * Safely trigger and observe Zustand `persist` client rehydration when
 * `skipHydration: true` is configured for SSR compatibility.
 */
export function useAuthHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    let active = true;
    const markHydrated = () => {
      if (active) {
        setHydrated(true);
      }
    };

    const unsub = useAuthStore.persist.onFinishHydration(markHydrated);
    if (useAuthStore.persist.hasHydrated()) {
      markHydrated();
    } else {
      void Promise.resolve(useAuthStore.persist.rehydrate()).finally(markHydrated);
    }

    return () => {
      active = false;
      unsub();
    };
  }, []);

  return hydrated;
}
