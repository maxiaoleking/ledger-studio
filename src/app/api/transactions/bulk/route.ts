import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function POST(req: NextRequest) {
  try {
    const { ids, category, type, transfer_account_id } = await req.json();
    if (!Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json({ error: "ids required" }, { status: 400 });
    }
    const numIds = ids.map(Number).filter(Number.isFinite);
    const sets: string[] = ["updated_at = NOW()"];
    const params: unknown[] = [numIds];

    if (category !== undefined) {
      params.push(String(category));
      sets.push(`category = $${params.length}`);
    }
    if (type !== undefined) {
      params.push(String(type));
      sets.push(`type = $${params.length}`);
    }
    if (transfer_account_id !== undefined) {
      params.push(transfer_account_id ? Number(transfer_account_id) : null);
      sets.push(`transfer_account_id = $${params.length}`);
    }

    const updated = await query(
      `UPDATE transactions SET ${sets.join(", ")} WHERE id = ANY($1::int[]) RETURNING id`,
      params
    );
    return NextResponse.json({ updatedCount: updated.length });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
