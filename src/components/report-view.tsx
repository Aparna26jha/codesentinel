"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { ScoreRing } from "@/components/score-ring";
import { VerdictPill, verdictColor } from "@/components/verdict-pill";
import { AUTHOR, THRESHOLDS } from "@/lib/constants";
import { MITRE_LABEL } from "@/lib/engine/rules";
import type { ScanReport } from "@/lib/engine/types";
import { formatBytes, formatPercent, formatWhen } from "@/lib/format";
import { readLocal } from "@/lib/local-archive";

export function ReportView() {
  const params = useParams<{ id: string }>();
  const [report, setReport] = useState<ScanReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const id = params.id;
    let cancel = false;
    void (async () => {
      const local = readLocal().find((scan) => scan.id === id) ?? null;
      try {
        const response = await fetch(`/api/history/${id}`, { cache: "no-store" });
        if (response.ok) {
          const data = (await response.json()) as { report: ScanReport };
          if (!cancel) setReport(data.report);
          if (!cancel) setLoading(false);
          return;
        }
      } catch {
        /* fall through to the browser copy */
      }
      if (!cancel) setReport(local);
      if (!cancel) setLoading(false);
    })();
    return () => {
      cancel = true;
    };
  }, [params.id]);

  if (loading) return <p className="empty">Opening the report…</p>;
  if (!report) {
    return (
      <div className="card">
        <h1>Scan not found</h1>
        <p className="sub">That report is not in this archive. It may have been removed, or it was saved in another browser.</p>
        <Link className="btn btn-primary" href="/history" style={{ marginTop: 14 }}>
          Back to the archive
        </Link>
      </div>
    );
  }

  const maxCategory = Math.max(1, ...report.categories.map((category) => category.weight));

  function download() {
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `${report?.fileName ?? "scan"}.codesentinel.json`;
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <div className="row no-print">
        <Link href="/scan">Scanner</Link>
        <span className="muted">/</span>
        <Link href="/history">Archive</Link>
      </div>
      <div className="spread" style={{ marginTop: 10 }}>
        <div>
          <p className="kicker">{formatWhen(report.scannedAt)}</p>
          <h1 className="file" style={{ fontSize: "clamp(28px, 4vw, 44px)" }}>
            {report.fileName}
          </h1>
        </div>
        <div className="row no-print">
          <button className="btn" type="button" onClick={download}>
            Export JSON
          </button>
          <button className="btn" type="button" onClick={() => window.print()}>
            Print
          </button>
        </div>
      </div>

      <section className="card" style={{ marginTop: 16 }}>
        <div className="report-head">
          <ScoreRing score={report.score} verdict={report.verdict} />
          <div>
            <VerdictPill verdict={report.verdict} />
            <p className="lead" style={{ fontSize: 17 }}>
              {report.summary}
            </p>
          </div>
        </div>
        <div className="meter" aria-hidden="true">
          <i style={{ width: `${report.score}%`, background: verdictColor(report.verdict) }} />
          <em style={{ left: `${THRESHOLDS.suspicious}%` }} />
          <em style={{ left: `${THRESHOLDS.malicious}%` }} />
        </div>
        <div className="meter-labels">
          <span>0 clean</span>
          <span>{THRESHOLDS.suspicious} suspicious</span>
          <span>{THRESHOLDS.malicious} malicious</span>
          <span>100</span>
        </div>
        <div className="meta">
          <div>
            <span>Language</span>
            <strong>{report.language}</strong>
          </div>
          <div>
            <span>Size</span>
            <strong>{formatBytes(report.fileSize)}</strong>
          </div>
          <div>
            <span>Entropy</span>
            <strong>{report.entropy.toFixed(2)} bits/byte</strong>
          </div>
          <div>
            <span>Printable</span>
            <strong>{formatPercent(report.printableRatio)}</strong>
          </div>
        </div>
        <div className="hash">
          <div>
            <span>SHA-256</span>
            <code>{report.sha256}</code>
          </div>
          <button
            className="btn no-print"
            type="button"
            onClick={() => {
              void navigator.clipboard.writeText(report.sha256).then(() => {
                setCopied(true);
                window.setTimeout(() => setCopied(false), 1200);
              });
            }}
          >
            {copied ? "Copied" : "Copy"}
          </button>
        </div>
      </section>

      {report.decodedPreviews.length > 0 ? (
        <section className="preview">
          <strong>Static decode preview</strong>
          <p className="sub">Recovered from a quoted base64 literal so you can read it. CodeSentinel did not run it.</p>
          {report.decodedPreviews.map((item) => (
            <pre key={item.source}>{item.preview}</pre>
          ))}
        </section>
      ) : null}

      <section className="split">
        <div className="stack">
          <article className="card">
            <h2>Findings · {report.findings.length}</h2>
            {report.findings.length === 0 ? <p className="empty">No indicators fired.</p> : null}
            <div className="findings" style={{ marginTop: 12 }}>
              {report.findings.map((finding) => (
                <article key={finding.id} className="finding">
                  <header>
                    <strong>{finding.title}</strong>
                    <span className={`pill pill-${finding.severity}`}>{finding.severity}</span>
                  </header>
                  <p>{finding.description}</p>
                  <p className="weights">
                    {finding.ruleId} · +{finding.appliedWeight}
                    {finding.appliedWeight !== finding.baseWeight ? ` (base ${finding.baseWeight})` : ""} · signal{" "}
                    {Math.round(finding.signal * 100)}
                    {finding.mitre ? ` · ${finding.mitre} ${MITRE_LABEL[finding.mitre] ?? ""}` : ""}
                    {finding.inComment ? " · comment only" : ""}
                    {finding.occurrences > 1 ? ` · ${finding.occurrences} lines` : ""}
                  </p>
                  {finding.lines.map((line) => (
                    <div key={`${finding.id}-${line.line}`} className="excerpt">
                      L{line.line}: {line.excerpt}
                    </div>
                  ))}
                </article>
              ))}
            </div>
          </article>
        </div>
        <div className="stack">
          <article className="card">
            <h2>Where the points went</h2>
            <div className="bars" style={{ marginTop: 14 }}>
              {report.categories.map((category) => (
                <div key={category.category}>
                  <span>{category.label}</span>
                  <i style={{ width: `${(category.weight / maxCategory) * 100}%` }} />
                  <span>{category.weight}</span>
                </div>
              ))}
            </div>
          </article>
          <article className="card">
            <h2>Score arithmetic</h2>
            <table className="math">
              <thead>
                <tr>
                  <th>Indicator</th>
                  <th>Points</th>
                </tr>
              </thead>
              <tbody>
                {report.findings.map((finding) => (
                  <tr key={`${finding.id}-math`}>
                    <td>{finding.ruleId}</td>
                    <td>+{finding.appliedWeight}</td>
                  </tr>
                ))}
                <tr>
                  <td>Raw total</td>
                  <td>{report.rawScore}</td>
                </tr>
                <tr>
                  <td>Capped score</td>
                  <td>{report.score}</td>
                </tr>
              </tbody>
            </table>
            <p className="sub">{report.modelNote}</p>
          </article>
        </div>
      </section>
      <p className="print-credit">
        CodeSentinel {report.engineVersion} · Made by {AUTHOR.name} · {AUTHOR.roll}
      </p>
    </>
  );
}
