"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { VerdictPill } from "@/components/verdict-pill";
import { formatWhen } from "@/lib/format";
import { removeLocal } from "@/lib/local-archive";
import type { Verdict } from "@/lib/engine/types";
import { useArchive } from "@/lib/use-archive";

const FILTERS: Array<{ id: "all" | Verdict; label: string }> = [
  { id: "all", label: "All" },
  { id: "malicious", label: "Malicious" },
  { id: "suspicious", label: "Suspicious" },
  { id: "clean", label: "Clean" },
];

export function HistoryView() {
  const { scans, loading, storage, durable, refresh } = useArchive();
  const [filter, setFilter] = useState<(typeof FILTERS)[number]["id"]>("all");
  const [query, setQuery] = useState("");

  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return scans.filter((scan) => {
      if (filter !== "all" && scan.verdict !== filter) return false;
      if (!needle) return true;
      return scan.fileName.toLowerCase().includes(needle) || scan.sha256.startsWith(needle);
    });
  }, [scans, filter, query]);

  async function onDelete(id: string, fileName: string) {
    if (!window.confirm(`Remove ${fileName} from the archive?`)) return;
    await fetch(`/api/history/${id}`, { method: "DELETE" });
    removeLocal(id);
    await refresh();
  }

  return (
    <>
      <p className="kicker">Archive</p>
      <div className="spread">
        <div>
          <h1>Past scans</h1>
          <p className="lead">
            Stored in {storage}
            {durable ? "." : ". This browser also keeps a copy, so a cloud deploy still remembers your demo."}
          </p>
        </div>
        <Link className="btn btn-primary" href="/scan">
          New scan
        </Link>
      </div>

      <div className="row" style={{ marginTop: 18 }}>
        <div className="filters">
          {FILTERS.map((item) => (
            <button key={item.id} type="button" className={filter === item.id ? "on" : undefined} onClick={() => setFilter(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        <input
          type="search"
          placeholder="Filter by file name or hash"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          aria-label="Filter scans"
          style={{ maxWidth: 320 }}
        />
      </div>

      <div className="table-wrap card" style={{ marginTop: 16, padding: 8 }}>
        {loading ? <p className="empty">Reading the archive…</p> : null}
        {!loading && visible.length === 0 ? (
          <p className="empty">Nothing matches. Scan a lab fixture and it will show up here.</p>
        ) : null}
        {visible.length > 0 ? (
          <table className="data">
            <thead>
              <tr>
                <th>File</th>
                <th>Verdict</th>
                <th>Score</th>
                <th>Language</th>
                <th>When</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {visible.map((scan) => (
                <tr key={scan.id}>
                  <td>
                    <Link className="file" href={`/report/${scan.id}`}>
                      {scan.fileName}
                    </Link>
                  </td>
                  <td>
                    <VerdictPill verdict={scan.verdict} />
                  </td>
                  <td className="file">{scan.score}</td>
                  <td>{scan.language}</td>
                  <td className="muted">{formatWhen(scan.scannedAt)}</td>
                  <td>
                    <button className="btn btn-danger" type="button" onClick={() => void onDelete(scan.id, scan.fileName)}>
                      Remove
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : null}
      </div>
    </>
  );
}
