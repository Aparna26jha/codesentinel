"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { VerdictPill } from "@/components/verdict-pill";
import { LIMITS } from "@/lib/constants";
import type { ScanReport } from "@/lib/engine/types";
import { upsertLocal } from "@/lib/local-archive";
import { SAMPLES } from "@/lib/samples";

const STEPS = [
  "Hashing the bytes",
  "Measuring entropy",
  "Matching the catalog",
  "Scoring combinations",
  "Writing the verdict",
];

type Payload = { content: string; encoding: "utf8" | "base64" };

export function Scanner() {
  const router = useRouter();
  const [hot, setHot] = useState(false);
  const [phase, setPhase] = useState<"idle" | "working" | "error">("idle");
  const [step, setStep] = useState(0);
  const [error, setError] = useState("");
  const [paste, setPaste] = useState("");
  const [pasteName, setPasteName] = useState("pasted-snippet.js");
  const [batch, setBatch] = useState<ScanReport[]>([]);

  async function scanOne(fileName: string, payload: Payload, redirect: boolean) {
    const response = await fetch("/api/scan", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ fileName, ...payload }),
    });
    const data = (await response.json()) as { report?: ScanReport; error?: string };
    if (!response.ok || !data.report) throw new Error(data.error || "The scan failed.");
    upsertLocal(data.report);
    if (redirect) router.push(`/report/${data.report.id}`);
    return data.report;
  }

  async function run(items: { fileName: string; payload: Payload }[]) {
    if (items.length === 0) return;
    setError("");
    setBatch([]);
    setPhase("working");
    setStep(0);
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let index = 0;
    const timer = window.setInterval(() => {
      index = Math.min(STEPS.length - 1, index + 1);
      setStep(index);
    }, reduce ? 40 : 420);

    try {
      if (!reduce) await wait(700);
      if (items.length === 1) {
        await scanOne(items[0].fileName, items[0].payload, true);
      } else {
        const reports: ScanReport[] = [];
        for (const item of items) reports.push(await scanOne(item.fileName, item.payload, false));
        setBatch(reports);
        setPhase("idle");
      }
    } catch (cause) {
      setPhase("error");
      setError(cause instanceof Error ? cause.message : "The scan failed.");
    } finally {
      window.clearInterval(timer);
    }
  }

  async function onFiles(files: File[]) {
    const accepted: { fileName: string; payload: Payload }[] = [];
    for (const file of files) {
      if (file.size > LIMITS.maxBytes) {
        setError(`${file.name} is larger than ${Math.round(LIMITS.maxBytes / 1024)} KB.`);
        setPhase("error");
        return;
      }
      accepted.push({ fileName: file.name, payload: await readPayload(file) });
    }
    await run(accepted);
  }

  return (
    <>
      <p className="kicker">Scanner</p>
      <h1>Drop a file</h1>
      <p className="lead">Scripts, notes, and small binaries. The largest file this demo accepts is 400 KB. Nothing you upload is run.</p>

      <section className="split">
        <div className="stack">
          <div
            className={`drop ${hot ? "hot" : ""}`}
            onDragOver={(event) => {
              event.preventDefault();
              setHot(true);
            }}
            onDragLeave={() => setHot(false)}
            onDrop={(event) => {
              event.preventDefault();
              setHot(false);
              void onFiles([...event.dataTransfer.files]);
            }}
          >
            <h2>{phase === "working" ? "Reading the file" : "Release to scan"}</h2>
            <p className="sub">or choose a file from this computer. You can drop several at once.</p>
            <div className="row" style={{ marginTop: 16 }}>
              <label className="btn btn-primary file-btn">
                Choose file
                <input
                  type="file"
                  multiple
                  disabled={phase === "working"}
                  onChange={(event) => {
                    const files = [...(event.target.files ?? [])];
                    event.target.value = "";
                    void onFiles(files);
                  }}
                />
              </label>
            </div>
            {phase === "working" ? (
              <ol className="steps">
                {STEPS.map((label, index) => (
                  <li key={label} className={index <= step ? "on" : undefined}>
                    <i className="dot" />
                    {label}
                  </li>
                ))}
              </ol>
            ) : null}
            {error ? <p className="banner">{error}</p> : null}
          </div>

          <form
            className="card stack"
            onSubmit={(event) => {
              event.preventDefault();
              if (!paste.trim()) {
                setError("Paste some source first.");
                setPhase("error");
                return;
              }
              void run([{ fileName: pasteName.trim() || "pasted-snippet.js", payload: { content: paste, encoding: "utf8" } }]);
            }}
          >
            <h2>Or paste source</h2>
            <label>
              <span className="muted">File name used for the report</span>
              <input
                style={{ marginTop: 6 }}
                value={pasteName}
                onChange={(event) => setPasteName(event.target.value)}
                aria-label="File name"
              />
            </label>
            <div className="filters">
              {[".js", ".py", ".php", ".ps1", ".txt"].map((ext) => (
                <button
                  key={ext}
                  type="button"
                  onClick={() => setPasteName((current) => current.replace(/\.[^.]+$/, "") + ext)}
                >
                  {ext}
                </button>
              ))}
            </div>
            <textarea
              value={paste}
              onChange={(event) => setPaste(event.target.value)}
              placeholder="Paste a script here"
              spellCheck={false}
              onKeyDown={(event) => {
                if ((event.metaKey || event.ctrlKey) && event.key === "Enter") {
                  event.currentTarget.form?.requestSubmit();
                }
              }}
            />
            <div className="row">
              <button className="btn btn-primary" type="submit" disabled={phase === "working"}>
                Scan paste
              </button>
              <span className="muted">Ctrl+Enter or Cmd+Enter</span>
            </div>
          </form>

          {batch.length > 0 ? (
            <article className="card">
              <h2>Batch results</h2>
              <div className="list">
                {batch.map((report) => (
                  <a key={report.id} href={`/report/${report.id}`}>
                    <strong className="file">{report.fileName}</strong>
                    <VerdictPill verdict={report.verdict} />
                    <span>{report.score}</span>
                  </a>
                ))}
              </div>
            </article>
          ) : null}
        </div>

        <aside className="card">
          <h2>Lab fixtures</h2>
          <p className="sub">Synthetic files shipped with the project. They are safe to open. Use them in this order during the presentation.</p>
          <div className="samples" style={{ marginTop: 12 }}>
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                className="sample"
                type="button"
                disabled={phase === "working"}
                onClick={() => {
                  void (async () => {
                    const response = await fetch(`/samples/${encodeURIComponent(sample.file)}`);
                    if (!response.ok) {
                      setError("Could not load that fixture.");
                      setPhase("error");
                      return;
                    }
                    const content = await response.text();
                    await run([{ fileName: sample.file, payload: { content, encoding: "utf8" } }]);
                  })();
                }}
              >
                <strong>{sample.title}</strong>
                <p>{sample.blurb}</p>
                <VerdictPill verdict={sample.expect} />
              </button>
            ))}
          </div>
        </aside>
      </section>
    </>
  );
}

function wait(ms: number) {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function readPayload(file: File): Promise<Payload> {
  const textLike =
    /\.(js|mjs|cjs|jsx|ts|tsx|py|php|phtml|ps1|bat|cmd|vbs|html?|txt|md|json|xml|sh|bash|hta|csv|log)$/i.test(file.name) ||
    file.type.startsWith("text/");
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Could not read ${file.name}.`));
    if (textLike) {
      reader.onload = () => resolve({ encoding: "utf8", content: String(reader.result ?? "") });
      reader.readAsText(file);
      return;
    }
    reader.onload = () => {
      const url = String(reader.result ?? "");
      resolve({ encoding: "base64", content: url.split(",")[1] ?? "" });
    };
    reader.readAsDataURL(file);
  });
}
