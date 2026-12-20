import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { todayISO } from "@/lib/format";

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const account_id = Number(b.account_id);
    const market_value = Number(b.market_value);
    if (!Number.isFinite(account_id) || !Number.isFinite(market_value)) {
      return NextResponse.json({ error: "account_id and market_value required" }, { status: 400 });
    }
    const row = await queryOne(
      `INSERT INTO wealth_snapshots (
         account_id, snapshot_date, market_value, cost_basis,
         holding_pnl, holding_pnl_pct, cumulative_pnl, daily_pnl, source, note
       ) VALUES ($1,$2::date,$3,$4,$5,$6,$7,$8,$9,$10)
       RETURNING *`,
      [
        account_id,
        b.snapshot_date || todayISO(),
        market_value,
        b.cost_basis !== undefined && b.cost_basis !== "" ? Number(b.cost_basis) : null,
        b.holding_pnl !== undefined && b.holding_pnl !== "" ? Number(b.holding_pnl) : null,
        b.holding_pnl_pct !== undefined && b.holding_pnl_pct !== "" ? Number(b.holding_pnl_pct) : null,
        b.cumulative_pnl !== undefined && b.cumulative_pnl !== "" ? Number(b.cumulative_pnl) : null,
        b.daily_pnl !== undefined && b.daily_pnl !== "" ? Number(b.daily_pnl) : null,
        String(b.source || "manual"),
        String(b.note || ""),
      ]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
