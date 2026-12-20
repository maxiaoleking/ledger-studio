import { NextResponse } from "next/server";
import { queryOne } from "@/lib/db";

export async function GET() {
  try {
    const row = await queryOne<{ cnt: string }>("SELECT COUNT(*)::text AS cnt FROM transactions");
    return NextResponse.json({ ok: true, transactions: Number(row?.cnt ?? 0) });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String(e) }, { status: 500 });
  }
}
