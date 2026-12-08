"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { VerdictPill } from "@/components/verdict-pill";
import { AUTHOR, THRESHOLDS } from "@/lib/constants";
import { formatWhen } from "@/lib/format";
import { useArchive } from "@/lib/use-archive";

type Health = { rules?: number; storage?: string; durable?: boolean };

export function Dashboard() {
  const { scans, loading, storage, durable } = useArchive();
  const [rules, setRules] = useState<number | null>(null);

  useEffect(() => {
    void fetch("/api/health", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: Health) => setRules(data.rules ?? null))
      .catch(() => setRules(null));
  }, []);

  const malicious = scans.filter((scan) => scan.verdict === "malicious").length;
  const suspicious = scans.filter((scan) => scan.verdict === "suspicious").length;

  return (
    <>
      <p className="kicker">
        {AUTHOR.name} · {AUTHOR.roll}
      </p>
      <h1>CodeSentinel</h1>
      <p className="lead">
        Static detection for malicious code. A file is hashed, measured, and scored against a visible catalog.
        It is never executed, and it is not sent to an outside antivirus.
      </p>
      <div className="row" style={{ marginTop: 18 }}>
        <Link className="btn btn-primary" href="/scan">
          Scan a file
        </Link>
        <Link className="btn" href="/methodology">
          Read the method
        </Link>
      </div>

      <section className="stats">
        <article className="card stat">
          <span>Scans in view</span>
          <strong>{loading ? "—" : scans.length}</strong>
        </article>
        <article className="card stat">
          <span>Malicious</span>
          <strong>{loading ? "—" : malicious}</strong>
        </article>
        <article className="card stat">
          <span>Suspicious</span>
          <strong>{loading ? "—" : suspicious}</strong>
        </article>
        <article className="card stat">
          <span>Archive</span>
          <strong style={{ fontSize: 22 }}>{storage}</strong>
          <span>{durable ? "Shared and durable" : rules ? `${rules} rules loaded` : "This session"}</span>
        </article>
      </section>

      <section className="split">
        <article className="card">
          <div className="spread">
            <h2>Recent scans</h2>
            <Link href="/history">Archive</Link>
          </div>
          {loading ? <p className="empty">Reading the archive…</p> : null}
          {!loading && scans.length === 0 ? (
            <p className="empty">
              No scans yet. Open the scanner and try the clean utility, then the hidden script. The jump in score is the demo.
            </p>
          ) : null}
          <div className="list">
            {scans.slice(0, 6).map((scan) => (
              <Link key={scan.id} href={`/report/${scan.id}`}>
                <strong className="file">{scan.fileName}</strong>
                <VerdictPill verdict={scan.verdict} />
                <span className="muted">{formatWhen(scan.scannedAt)}</span>
              </Link>
            ))}
          </div>
        </article>

        <div className="stack">
          <article className="card">
            <h2>The pass</h2>
            <ol className="pipeline" style={{ marginTop: 14 }}>
              <li>
                <b>1</b>
                <div>
                  <strong>Hash</strong>
                  <p>SHA-256 of the raw bytes. The same file always produces the same digest.</p>
                </div>
              </li>
              <li>
                <b>2</b>
                <div>
                  <strong>Structure</strong>
                  <p>Extension tricks, headers, and Shannon entropy.</p>
                </div>
              </li>
              <li>
                <b>3</b>
                <div>
                  <strong>Catalog</strong>
                  <p>{rules ?? "—"} hand-written indicators, each with a weight.</p>
                </div>
              </li>
              <li>
                <b>4</b>
                <div>
                  <strong>Verdict</strong>
                  <p>A capped sum. Combination bonuses only when clues sit in live code.</p>
                </div>
              </li>
            </ol>
          </article>
          <article className="card">
            <h2>How to read a score</h2>
            <div className="scale" style={{ marginTop: 12 }}>
              <div>
                <span>0–{THRESHOLDS.suspicious - 1}</span>
                <span>
                  <i className="swatch" style={{ background: "var(--color-clean)" }} />
                  Clean
                </span>
              </div>
              <div>
                <span>
                  {THRESHOLDS.suspicious}–{THRESHOLDS.malicious - 1}
                </span>
                <span>
                  <i className="swatch" style={{ background: "var(--color-warn)" }} />
                  Suspicious
                </span>
              </div>
              <div>
                <span>{THRESHOLDS.malicious}–100</span>
                <span>
                  <i className="swatch" style={{ background: "var(--color-bad)" }} />
                  Malicious
                </span>
              </div>
            </div>
            <p className="sub">A clean result is not a promise of safety. A malicious result is a static judgment, not a conviction.</p>
          </article>
        </div>
      </section>
    </>
  );
}
