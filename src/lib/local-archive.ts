import type { ScanReport } from "@/lib/engine/types";

const KEY = "codesentinel.archive.v1";

export function readLocal(): ScanReport[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((item) => item && typeof item === "object" && typeof item.id === "string");
  } catch {
    return [];
  }
}

export function writeLocal(scans: ScanReport[]) {
  window.localStorage.setItem(KEY, JSON.stringify(scans.slice(0, 200)));
}

export function upsertLocal(report: ScanReport) {
  const next = [report, ...readLocal().filter((scan) => scan.id !== report.id)];
  writeLocal(next);
}

export function removeLocal(id: string) {
  writeLocal(readLocal().filter((scan) => scan.id !== id));
}

export function mergeScans(remote: ScanReport[], local: ScanReport[]) {
  const map = new Map<string, ScanReport>();
  for (const scan of remote) map.set(scan.id, scan);
  for (const scan of local) if (!map.has(scan.id)) map.set(scan.id, scan);
  return [...map.values()].sort((a, b) => (a.scannedAt < b.scannedAt ? 1 : -1));
}
