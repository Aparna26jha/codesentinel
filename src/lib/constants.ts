export const AUTHOR = {
  name: "Maahi Ramteke",
  roll: "1ST24CY015",
};

export const ENGINE = {
  name: "CodeSentinel",
  version: "1.0.0",
  model: "Hand-weighted linear indicators",
};

export const THRESHOLDS = {
  suspicious: 30,
  malicious: 65,
};

export const LIMITS = {
  maxBytes: 400 * 1024,
};

export function storageLabel(kind: string, durable: boolean): string {
  if (kind === "mongodb") return "MongoDB";
  if (kind === "sqlite" && durable) return "SQLite";
  if (kind === "sqlite") return "Temporary SQLite";
  return "Server session";
}
