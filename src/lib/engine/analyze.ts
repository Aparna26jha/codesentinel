import { createHash } from "node:crypto";
import { ENGINE, THRESHOLDS } from "@/lib/constants";
import { shannonEntropy, printableRatio } from "@/lib/engine/entropy";
import { CATEGORY_LABEL, RULES } from "@/lib/engine/rules";
import type {
  Category,
  DecodePreview,
  Finding,
  ScanReport,
  Severity,
  Verdict,
} from "@/lib/engine/types";

const EXEC_LIKE = new Set<Category>(["execution", "shell", "webshell", "macro"]);
const HIDE_LIKE = new Set<Category>(["obfuscation", "packing"]);

const EXTENSIONS: Record<string, string> = {
  js: "javascript",
  mjs: "javascript",
  cjs: "javascript",
  jsx: "javascript",
  ts: "typescript",
  tsx: "typescript",
  py: "python",
  php: "php",
  phtml: "php",
  ps1: "powershell",
  psm1: "powershell",
  bat: "batch",
  cmd: "batch",
  vbs: "vbscript",
  vbe: "vbscript",
  hta: "html",
  html: "html",
  htm: "html",
  sh: "shell",
  bash: "shell",
  exe: "binary",
  dll: "binary",
  scr: "binary",
  bin: "binary",
  txt: "text",
  md: "text",
  json: "json",
  xml: "xml",
  docm: "macro",
  xlsm: "macro",
};

const DOUBLE_EXT =
  /\.(pdf|docx?|xlsx?|pptx?|jpe?g|png|gif|txt|mp4|mp3|csv)\.(exe|scr|js|jse|vbs|vbe|bat|cmd|ps1|hta|msi|dll|com)$/i;

const TEXT_LANG = new Set([
  "javascript",
  "typescript",
  "python",
  "php",
  "powershell",
  "batch",
  "vbscript",
  "shell",
  "html",
  "text",
  "json",
  "xml",
  "macro",
  "unknown",
]);

export function analyzeFile(input: {
  id: string;
  fileName: string;
  bytes: Uint8Array;
  scannedAt: string;
}): ScanReport {
  const text = textFromBytes(input.bytes);
  const lines = text.split(/\r?\n/);
  const language = detectLanguage(input.fileName, input.bytes, text);
  const entropy = round3(shannonEntropy(input.bytes));
  const ratio = printableRatio(input.bytes);
  const findings: Finding[] = [];

  for (const rule of RULES) {
    if (!rule.languages.includes("*") && !rule.languages.includes(language)) continue;
    const hits = hitsFor(rule.pattern, lines);
    if (hits.length === 0) continue;
    const inComment = hits.every((hit) => hit.inComment);
    const extra = inComment ? 0 : Math.min(8, (hits.length - 1) * 3);
    const applied = Math.round(rule.weight * (inComment ? 0.35 : 1) + extra);
    if (applied <= 0) continue;
    findings.push(
      makeFinding({
        id: rule.id,
        ruleId: rule.id,
        title: rule.title,
        description: inComment
          ? `${rule.description} This match is only inside a comment, so its weight is discounted.`
          : rule.description,
        category: rule.category,
        severity: rule.severity,
        baseWeight: rule.weight,
        appliedWeight: applied,
        signal: inComment ? 0.38 : Math.min(0.96, 0.74 + hits.length * 0.05),
        occurrences: hits.length,
        inComment,
        mitre: rule.mitre,
        indicator: rule.indicator,
        lines: hits.slice(0, 3).map(({ line, excerpt }) => ({ line, excerpt })),
      }),
    );
  }

  pushStructural(findings, input.fileName, input.bytes, text, language, entropy);
  pushCombinations(findings);

  findings.sort((a, b) => b.appliedWeight - a.appliedWeight || a.ruleId.localeCompare(b.ruleId));

  const rawScore = findings.reduce((sum, finding) => sum + finding.appliedWeight, 0);
  const score = Math.min(100, rawScore);
  const verdict = decideVerdict(score, findings);
  const decodedPreviews = decodePreviews(text);
  const categories = categoryScores(findings);

  return {
    id: input.id,
    fileName: input.fileName,
    fileSize: input.bytes.length,
    sha256: createHash("sha256").update(input.bytes).digest("hex"),
    language,
    scannedAt: input.scannedAt,
    verdict,
    score,
    rawScore,
    entropy,
    printableRatio: ratio,
    findings,
    categories,
    summary: summarize(input.fileName, verdict, score, findings, decodedPreviews),
    modelNote:
      "Hand-weighted linear model. Live indicators add their full weight, comment-only matches are discounted to 35%, and combination bonuses apply only when the clues are outside comments. The total is capped at 100. The file was not executed.",
    decodedPreviews,
    engineVersion: ENGINE.version,
  };
}

function decideVerdict(score: number, findings: Finding[]): Verdict {
  const hasHigh = findings.some(
    (finding) =>
      !finding.inComment && (finding.severity === "high" || finding.severity === "critical"),
  );
  if (score >= THRESHOLDS.malicious && hasHigh) return "malicious";
  if (score >= THRESHOLDS.suspicious) return "suspicious";
  return "clean";
}

function pushStructural(
  findings: Finding[],
  fileName: string,
  bytes: Uint8Array,
  text: string,
  language: string,
  entropy: number,
) {
  if (DOUBLE_EXT.test(fileName)) {
    findings.push(
      structural({
        id: "STRUCT-MASQ",
        title: "Double extension",
        description:
          "The name looks like a document or media file, then ends in a script or program extension. That is a common way to disguise what will actually open.",
        category: "masquerade",
        severity: "high",
        weight: 26,
        indicator: fileName,
        mitre: "T1036",
      }),
    );
  }

  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) {
    findings.push(
      structural({
        id: "STRUCT-MZ",
        title: "Windows executable header",
        description:
          "The bytes start with MZ, the DOS header used by Windows executables. A header alone is not malicious. It tells the rest of the pass to treat the file as a binary.",
        category: "binary",
        severity: "info",
        weight: 8,
        indicator: "MZ",
      }),
    );
  }

  if (
    bytes.length >= 4 &&
    bytes[0] === 0x7f &&
    bytes[1] === 0x45 &&
    bytes[2] === 0x4c &&
    bytes[3] === 0x46
  ) {
    findings.push(
      structural({
        id: "STRUCT-ELF",
        title: "ELF executable header",
        description: "The bytes start with the ELF magic used by Linux executables. The header itself is only context.",
        category: "binary",
        severity: "info",
        weight: 6,
        indicator: "ELF",
      }),
    );
  }

  if (TEXT_LANG.has(language) && bytes.includes(0)) {
    findings.push(
      structural({
        id: "STRUCT-NUL",
        title: "Null bytes inside a script",
        description: "Scripts are text. Embedded null bytes often mean a program was pasted into a text file, or a string is being hidden from naive scanners.",
        category: "evasion",
        severity: "high",
        weight: 16,
        indicator: "NUL",
        mitre: "T1027",
      }),
    );
  }

  if (bytes.length >= 160 && entropy >= 7.2) {
    findings.push(
      structural({
        id: "STRUCT-ENTROPY",
        title: "Very high entropy",
        description: `Shannon entropy is ${entropy.toFixed(2)} bits/byte. Values this close to 8 usually mean compression, encryption, or packing rather than source code.`,
        category: "packing",
        severity: "high",
        weight: 22,
        indicator: entropy.toFixed(2),
        mitre: "T1027.002",
      }),
    );
  } else if (bytes.length >= 160 && entropy >= 6.55 && language !== "binary") {
    findings.push(
      structural({
        id: "STRUCT-ENTROPY",
        title: "Elevated entropy",
        description: `Shannon entropy is ${entropy.toFixed(2)} bits/byte. Ordinary source is usually lower. This can be packing, encoding, or a large random blob.`,
        category: "obfuscation",
        severity: "medium",
        weight: 12,
        indicator: entropy.toFixed(2),
        mitre: "T1027",
      }),
    );
  }

  const blobs = text.match(/[A-Za-z0-9+/]{120,}={0,2}/g) ?? [];
  if (blobs.length > 0) {
    findings.push(
      structural({
        id: "STRUCT-B64",
        title: "Long encoded blob",
        description: `Found ${blobs.length} base64-like span${blobs.length === 1 ? "" : "s"} of 120 characters or more. Long blobs are how a second stage is hidden in a text file.`,
        category: "obfuscation",
        severity: "medium",
        weight: Math.min(22, 14 + blobs.length * 2),
        indicator: `${blobs.length} blob${blobs.length === 1 ? "" : "s"}`,
        mitre: "T1140",
      }),
    );
  }

  const hexEscapes = text.match(/\\x[0-9a-fA-F]{2}/g) ?? [];
  if (hexEscapes.length >= 20) {
    findings.push(
      structural({
        id: "STRUCT-HEX",
        title: "Dense hex escapes",
        description: `${hexEscapes.length} \\xNN escapes. A pile of them is a common way to spell a string without using readable words.`,
        category: "obfuscation",
        severity: "medium",
        weight: 14,
        indicator: `${hexEscapes.length} escapes`,
        mitre: "T1027",
      }),
    );
  }

  if (/[\u200B\u200C\u200D\uFEFF]/.test(text)) {
    findings.push(
      structural({
        id: "STRUCT-ZWSP",
        title: "Hidden Unicode characters",
        description: "Zero-width or byte-order characters can change how a file looks without changing the words a person thinks they read.",
        category: "obfuscation",
        severity: "medium",
        weight: 12,
        indicator: "U+200B",
        mitre: "T1027",
      }),
    );
  }
}

function pushCombinations(findings: Finding[]) {
  const live = findings.filter((finding) => !finding.inComment);
  const categories = new Set(live.map((finding) => finding.category));
  const has = (category: Category) => categories.has(category);
  const exec = [...EXEC_LIKE].some((category) => has(category));
  const hide = [...HIDE_LIKE].some((category) => has(category));

  if (exec && hide) {
    findings.push(
      combo({
        id: "COMBO-OBF-EXEC",
        title: "Obfuscated execution chain",
        description: "A decode or packing clue shows up together with something that runs code. That pairing is more serious than either clue alone.",
        weight: 24,
        severity: "high",
      }),
    );
  }

  if (has("network") && exec) {
    findings.push(
      combo({
        id: "COMBO-NET-EXEC",
        title: "Execution with a network clue",
        description: "The file both talks about running code and moving data over the network.",
        weight: 16,
        severity: "high",
      }),
    );
  }

  if (has("shell") && has("evasion")) {
    findings.push(
      combo({
        id: "COMBO-HIDDEN-SHELL",
        title: "Quiet shell launcher",
        description: "A shell launch sits next to a hiding or policy-bypass clue.",
        weight: 12,
        severity: "high",
      }),
    );
  }

  if (has("masquerade") && (exec || has("shell"))) {
    findings.push(
      combo({
        id: "COMBO-MASQ",
        title: "Disguised script",
        description: "The file name pretends to be a document, and the contents can start a command.",
        weight: 10,
        severity: "high",
      }),
    );
  }

  if (has("packing") && live.some((finding) => finding.ruleId === "BIN-INJECT")) {
    findings.push(
      combo({
        id: "COMBO-PACK-INJECT",
        title: "Packed injection markers",
        description: "A packer marker and process-injection API names were found together.",
        weight: 14,
        severity: "high",
      }),
    );
  }

  const impactCount = live.filter((finding) => finding.category === "impact").length;
  if (impactCount >= 2) {
    findings.push(
      combo({
        id: "COMBO-IMPACT",
        title: "Extortion-note language",
        description: "Several ransom-note phrases appear together. This bonus is about the wording, not an encryption algorithm.",
        weight: 16,
        severity: "high",
      }),
    );
  }

  const minerCount = live.filter((finding) => finding.category === "miner").length;
  if (minerCount >= 2) {
    findings.push(
      combo({
        id: "COMBO-MINER",
        title: "Stacked miner indicators",
        description: "More than one cryptomining clue is present. A lone keyword would not earn this bonus.",
        weight: 10,
        severity: "medium",
      }),
    );
  }
}

function summarize(
  fileName: string,
  verdict: Verdict,
  score: number,
  findings: Finding[],
  previews: DecodePreview[],
): string {
  const notable = findings.filter((finding) => !finding.ruleId.startsWith("COMBO-")).slice(0, 3);
  const names = notable.map((finding) => finding.title.toLowerCase()).join(", ");
  const untouched = "Nothing in the file was executed.";
  if (findings.length === 0) {
    return `${fileName} matched none of the indicator rules, and the structural checks stayed quiet. A clean result means this pass found no strong static clues. It is not a proof that the file is safe in every context. ${untouched}`;
  }

  const impactStory = findings.every(
    (finding) => finding.category === "impact" || finding.ruleId === "COMBO-IMPACT",
  );
  const basis = impactStory
    ? " This score comes from extortion-note language. No encrypting routine was found."
    : "";
  const decoded = previews.length
    ? " A static decode preview is included and was not run."
    : "";

  if (verdict === "malicious") {
    return `${fileName} scored ${score}/100. The strongest clues are ${names}.${basis}${decoded} ${untouched}`;
  }
  if (verdict === "suspicious") {
    return `${fileName} scored ${score}/100, above the clean range and short of the malicious threshold. Main clues: ${names}.${decoded} ${untouched}`;
  }
  return `${fileName} scored ${score}/100. The clues are light or only appear in comments (${names}), so the verdict stays clean. ${untouched}`;
}

function decodePreviews(text: string): DecodePreview[] {
  const previews: DecodePreview[] = [];
  const pattern = /["']([A-Za-z0-9+/]{16,}={0,2})["']/g;
  for (const match of text.matchAll(pattern)) {
    const encoded = match[1];
    const preview = Buffer.from(encoded, "base64").toString("utf8");
    if (preview.length < 8 || preview.length > 240) continue;
    if (!/^[\t\n\r\x20-\x7e]+$/.test(preview)) continue;
    const letters = (preview.match(/[A-Za-z]/g) ?? []).length;
    if (letters / preview.length < 0.45) continue;
    previews.push({
      source: encoded.length > 28 ? `${encoded.slice(0, 28)}…` : encoded,
      preview,
    });
    if (previews.length >= 3) break;
  }
  return previews;
}

function detectLanguage(fileName: string, bytes: Uint8Array, text: string): string {
  const base = fileName.split(/[/\\]/).pop() ?? fileName;
  const ext = base.includes(".") ? (base.split(".").pop() ?? "").toLowerCase() : "";
  let language = EXTENSIONS[ext] ?? "unknown";
  if ((language === "text" || language === "unknown") && /^\s*<\?php/i.test(text)) language = "php";
  if ((language === "text" || language === "unknown" || language === "html") && /^#!/.test(text)) {
    if (/python/.test(text.slice(0, 80))) language = "python";
    else if (/\b(bash|sh)\b/.test(text.slice(0, 80))) language = "shell";
  }
  if (bytes.length >= 2 && bytes[0] === 0x4d && bytes[1] === 0x5a) language = "binary";
  if (bytes.length >= 4 && bytes[0] === 0x7f && bytes[1] === 0x45 && bytes[2] === 0x4c && bytes[3] === 0x46) {
    language = "binary";
  }
  return language;
}

function textFromBytes(bytes: Uint8Array): string {
  let nuls = 0;
  const sample = Math.min(bytes.length, 12000);
  for (let i = 0; i < sample; i += 1) if (bytes[i] === 0) nuls += 1;
  if (nuls > 1) return Buffer.from(bytes).toString("latin1");
  return Buffer.from(bytes).toString("utf8");
}

function hitsFor(pattern: RegExp, lines: string[]) {
  const flags = pattern.flags.replace("g", "");
  const expression = new RegExp(pattern.source, flags);
  const hits: { line: number; excerpt: string; inComment: boolean }[] = [];
  lines.forEach((line, index) => {
    expression.lastIndex = 0;
    if (!expression.test(line)) return;
    hits.push({
      line: index + 1,
      excerpt: excerptOf(line),
      inComment: isCommentLine(line),
    });
  });
  return hits;
}

function isCommentLine(line: string): boolean {
  const trimmed = line.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith("//") ||
    trimmed.startsWith("#") ||
    trimmed.startsWith("/*") ||
    trimmed.startsWith("*") ||
    trimmed.startsWith("<!--") ||
    /^rem\b/i.test(trimmed) ||
    trimmed.startsWith("'")
  );
}

function excerptOf(line: string): string {
  const clean = line
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  const redacted = clean.replace(
    /[A-Za-z0-9+/]{48,}={0,2}/g,
    (blob) => `${blob.slice(0, 18)}…[encoded ${blob.length}]`,
  );
  return redacted.length > 180 ? `${redacted.slice(0, 177)}…` : redacted;
}

function makeFinding(input: Finding): Finding {
  return input;
}

function structural(input: {
  id: string;
  title: string;
  description: string;
  category: Category;
  severity: Severity;
  weight: number;
  indicator: string;
  mitre?: string;
}): Finding {
  return {
    id: input.id,
    ruleId: input.id,
    title: input.title,
    description: input.description,
    category: input.category,
    severity: input.severity,
    baseWeight: input.weight,
    appliedWeight: input.weight,
    signal: 0.8,
    occurrences: 1,
    inComment: false,
    mitre: input.mitre,
    indicator: input.indicator,
    lines: [],
  };
}

function combo(input: {
  id: string;
  title: string;
  description: string;
  weight: number;
  severity: Severity;
}): Finding {
  return {
    id: input.id,
    ruleId: input.id,
    title: input.title,
    description: input.description,
    category: "combination",
    severity: input.severity,
    baseWeight: input.weight,
    appliedWeight: input.weight,
    signal: 0.86,
    occurrences: 1,
    inComment: false,
    indicator: "combination",
    lines: [],
  };
}

function categoryScores(findings: Finding[]) {
  const totals = new Map<Category, number>();
  for (const finding of findings) {
    totals.set(finding.category, (totals.get(finding.category) ?? 0) + finding.appliedWeight);
  }
  return [...totals.entries()]
    .map(([category, weight]) => ({ category, label: CATEGORY_LABEL[category], weight }))
    .sort((a, b) => b.weight - a.weight);
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}
