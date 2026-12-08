import { randomBytes } from "node:crypto";
import { NextResponse } from "next/server";
import { LIMITS } from "@/lib/constants";
import { analyzeFile } from "@/lib/engine/analyze";
import { getArchive } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 15;

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Send JSON with a file name and the file contents." }, { status: 400 });
  }

  if (!body || typeof body !== "object") {
    return NextResponse.json({ error: "Send JSON with a file name and the file contents." }, { status: 400 });
  }

  const record = body as { fileName?: unknown; content?: unknown; encoding?: unknown };
  if (typeof record.fileName !== "string" || typeof record.content !== "string") {
    return NextResponse.json({ error: "A file name and file contents are required." }, { status: 400 });
  }
  if (record.content.length > 800_000) {
    return NextResponse.json({ error: "That file is too large for this demo." }, { status: 413 });
  }

  const encoding = record.encoding === "base64" ? "base64" : "utf8";
  const bytes = encoding === "base64" ? Buffer.from(record.content, "base64") : Buffer.from(record.content, "utf8");
  if (bytes.length === 0) {
    return NextResponse.json({ error: "That file is empty." }, { status: 400 });
  }
  if (bytes.length > LIMITS.maxBytes) {
    return NextResponse.json(
      { error: `Files are limited to ${Math.round(LIMITS.maxBytes / 1024)} KB in this demo.` },
      { status: 413 },
    );
  }

  const report = analyzeFile({
    id: `scan_${randomBytes(6).toString("hex")}`,
    fileName: cleanName(record.fileName),
    bytes,
    scannedAt: new Date().toISOString(),
  });

  const archive = await getArchive();
  let saved = true;
  try {
    await archive.save(report);
  } catch {
    saved = false;
  }

  return NextResponse.json({
    report,
    storage: archive.kind,
    durable: saved && archive.durable,
  });
}

function cleanName(name: string) {
  const base = name.split(/[/\\]/).pop()?.trim() || "untitled.txt";
  const cleaned = base.replace(/[^\w.\- ()[\]]+/g, "_").slice(0, 180);
  return cleaned || "untitled.txt";
}
