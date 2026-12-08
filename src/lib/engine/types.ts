export type Severity = "info" | "low" | "medium" | "high" | "critical";

export type Category =
  | "obfuscation"
  | "execution"
  | "shell"
  | "network"
  | "evasion"
  | "credential"
  | "impact"
  | "miner"
  | "packing"
  | "masquerade"
  | "webshell"
  | "persistence"
  | "macro"
  | "binary"
  | "combination";

export type Verdict = "clean" | "suspicious" | "malicious";

export type CatalogEntry = {
  id: string;
  title: string;
  description: string;
  category: Category;
  severity: Severity;
  weight: number;
  indicator: string;
  mitre?: string;
};

export type Rule = CatalogEntry & {
  languages: string[];
  pattern: RegExp;
};

export type Finding = {
  id: string;
  ruleId: string;
  title: string;
  description: string;
  category: Category;
  severity: Severity;
  baseWeight: number;
  appliedWeight: number;
  signal: number;
  occurrences: number;
  inComment: boolean;
  mitre?: string;
  indicator: string;
  lines: { line: number; excerpt: string }[];
};

export type DecodePreview = {
  source: string;
  preview: string;
};

export type CategoryScore = {
  category: Category;
  label: string;
  weight: number;
};

export type ScanReport = {
  id: string;
  fileName: string;
  fileSize: number;
  sha256: string;
  language: string;
  scannedAt: string;
  verdict: Verdict;
  score: number;
  rawScore: number;
  entropy: number;
  printableRatio: number;
  findings: Finding[];
  categories: CategoryScore[];
  summary: string;
  modelNote: string;
  decodedPreviews: DecodePreview[];
  engineVersion: string;
};
