import { NextResponse } from "next/server";
import { getArchive } from "@/lib/store";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type Context = { params: Promise<{ id: string }> };

function validId(id: string) {
  return /^scan_[a-f0-9]{8,32}$/i.test(id);
}

export async function GET(_request: Request, context: Context) {
  const { id } = await context.params;
  if (!validId(id)) return NextResponse.json({ error: "Unknown scan." }, { status: 400 });
  const archive = await getArchive();
  const report = await archive.get(id);
  if (!report) return NextResponse.json({ error: "That scan is not in the archive." }, { status: 404 });
  return NextResponse.json({ report, storage: archive.kind, durable: archive.durable });
}

export async function DELETE(_request: Request, context: Context) {
  const { id } = await context.params;
  if (!validId(id)) return NextResponse.json({ error: "Unknown scan." }, { status: 400 });
  const archive = await getArchive();
  await archive.remove(id);
  return NextResponse.json({ ok: true });
}
