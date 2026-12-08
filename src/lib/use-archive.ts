"use client";

import { useCallback, useEffect, useState } from "react";
import { storageLabel } from "@/lib/constants";
import type { ScanReport } from "@/lib/engine/types";
import { mergeScans, readLocal } from "@/lib/local-archive";

export function useArchive() {
  const [scans, setScans] = useState<ScanReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [storage, setStorage] = useState("Checking archive");
  const [durable, setDurable] = useState(false);

  const refresh = useCallback(async () => {
    let remote: ScanReport[] = [];
    try {
      const response = await fetch("/api/history", { cache: "no-store" });
      if (response.ok) {
        const data = (await response.json()) as {
          scans?: ScanReport[];
          storage?: string;
          durable?: boolean;
        };
        remote = data.scans ?? [];
        setStorage(storageLabel(data.storage ?? "memory", Boolean(data.durable)));
        setDurable(Boolean(data.durable));
      }
    } catch {
      setStorage("This browser");
      setDurable(false);
    }
    setScans(mergeScans(remote, readLocal()));
    setLoading(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { scans, loading, storage, durable, refresh };
}
