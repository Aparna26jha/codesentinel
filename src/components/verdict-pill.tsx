import type { Verdict } from "@/lib/engine/types";

export function verdictColor(verdict: Verdict) {
  if (verdict === "malicious") return "var(--color-bad)";
  if (verdict === "suspicious") return "var(--color-warn)";
  return "var(--color-clean)";
}

export function VerdictPill({ verdict }: { verdict: Verdict }) {
  return <span className={`pill pill-${verdict}`}>{verdict}</span>;
}
