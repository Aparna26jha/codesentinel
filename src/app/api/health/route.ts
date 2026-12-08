import { NextResponse } from "next/server";
import { ENGINE, THRESHOLDS } from "@/lib/constants";
import { RULE_COUNT } from "@/lib/engine/rules";
import { getArchive } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const archive = await getArchive();
  const scans = await archive.list();
  return NextResponse.json({
    name: ENGINE.name,
    version: ENGINE.version,
    model: ENGINE.model,
    rules: RULE_COUNT,
    thresholds: THRESHOLDS,
    storage: archive.kind,
    durable: archive.durable,
    scans: scans.length,
  });
}
