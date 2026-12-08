import type { Verdict } from "@/lib/engine/types";

export type Sample = {
  id: string;
  file: string;
  title: string;
  blurb: string;
  expect: Verdict;
};

export const SAMPLES: Sample[] = [
  {
    id: "clean",
    file: "clean-utils.js",
    title: "Clean utility",
    blurb: "Ordinary helpers. Expected verdict: clean.",
    expect: "clean",
  },
  {
    id: "obfuscated",
    file: "obfuscated-lab.js",
    title: "Hidden script",
    blurb: "eval around a base64 string. Expected verdict: malicious.",
    expect: "malicious",
  },
  {
    id: "php",
    file: "lab-loader.php",
    title: "PHP loader",
    blurb: "eval of a fixed decoded echo. Expected verdict: malicious.",
    expect: "malicious",
  },
  {
    id: "masquerade",
    file: "invoice.pdf.cmd",
    title: "Disguised command",
    blurb: "A document name with a command extension. Expected verdict: malicious.",
    expect: "malicious",
  },
  {
    id: "miner",
    file: "miner-lab.js",
    title: "Miner strings",
    blurb: "Pool and algorithm names only. Expected verdict: suspicious.",
    expect: "suspicious",
  },
  {
    id: "note",
    file: "ransom-note.txt",
    title: "Extortion note",
    blurb: "Ransom wording, no encryption code. Expected verdict: malicious.",
    expect: "malicious",
  },
  {
    id: "packed",
    file: "packed-header.txt",
    title: "Packed header",
    blurb: "Synthetic MZ, packer, and injection names. Expected verdict: malicious.",
    expect: "malicious",
  },
];
