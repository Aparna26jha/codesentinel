import { NextResponse } from "next/server";
import { getArchive } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const archive = await getArchive();
  const scans = await archive.list();
  return NextResponse.json({
    scans,
    storage: archive.kind,
    durable: archive.durable,
  });
}
