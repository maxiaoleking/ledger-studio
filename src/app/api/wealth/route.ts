import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  try {
    const accounts = await query<{
      id: number;
      name: string;
      platform: string;
      subtype: string;
      latest_market_value: number | null;
      holding_pnl: number | null;
      holding_pnl_pct: number | null;
      cumulative_pnl: number | null;
      daily_pnl: number | null;
      latest_date: string | null;
      last_note: string | null;
    }>(
      `SELECT a.id, a.name, a.platform, a.subtype,
              s.market_value::float8 AS latest_market_value,
              s.holding_pnl::float8 AS holding_pnl,
              s.holding_pnl_pct::float8 AS holding_pnl_pct,
              s.cumulative_pnl::float8 AS cumulative_pnl,
              s.daily_pnl::float8 AS daily_pnl,
              s.snapshot_date::text AS latest_date,
              s.note AS last_note
       FROM accounts a
       LEFT JOIN LATERAL (
         SELECT * FROM wealth_snapshots ws
         WHERE ws.account_id = a.id
         ORDER BY ws.snapshot_date DESC, ws.id DESC
         LIMIT 1
       ) s ON TRUE
       WHERE a.kind = 'asset' AND a.subtype = 'investment' AND a.archived = FALSE
       ORDER BY a.platform ASC, COALESCE(s.market_value, 0) DESC, a.id ASC`
    );

    const history = await query<{
      id: number;
      account_id: number;
      account_name: string;
      platform: string;
      snapshot_date: string;
      market_value: number;
      holding_pnl: number | null;
      holding_pnl_pct: number | null;
      cumulative_pnl: number | null;
      daily_pnl: number | null;
      note: string;
      source: string;
    }>(
      `SELECT s.id, s.account_id, a.name AS account_name, a.platform,
              s.snapshot_date::text AS snapshot_date,
              s.market_value::float8 AS market_value,
              s.holding_pnl::float8 AS holding_pnl,
              s.holding_pnl_pct::float8 AS holding_pnl_pct,
              s.cumulative_pnl::float8 AS cumulative_pnl,
              s.daily_pnl::float8 AS daily_pnl,
              s.note, s.source
       FROM wealth_snapshots s
       JOIN accounts a ON a.id = s.account_id
       ORDER BY s.snapshot_date DESC, s.id DESC
       LIMIT 100`
    );

    // Group by platform
    const byPlatform: Record<string, { platform: string; totalValue: number; totalCumPnl: number; totalHoldingPnl: number; accounts: typeof accounts }> = {};
    for (const acc of accounts) {
      const p = acc.platform || "其他平台";
      if (!byPlatform[p]) {
        byPlatform[p] = { platform: p, totalValue: 0, totalCumPnl: 0, totalHoldingPnl: 0, accounts: [] };
      }
      byPlatform[p].totalValue += Number(acc.latest_market_value ?? 0);
      byPlatform[p].totalCumPnl += Number(acc.cumulative_pnl ?? 0);
      byPlatform[p].totalHoldingPnl += Number(acc.holding_pnl ?? 0);
      byPlatform[p].accounts.push(acc);
    }

    const totalValue = accounts.reduce((s, a) => s + Number(a.latest_market_value ?? 0), 0);
    const totalCumPnl = accounts.reduce((s, a) => s + Number(a.cumulative_pnl ?? 0), 0);
    const totalHoldingPnl = accounts.reduce((s, a) => s + Number(a.holding_pnl ?? 0), 0);

    return NextResponse.json({
      totalValue,
      totalCumPnl,
      totalHoldingPnl,
      platforms: Object.values(byPlatform),
      accounts,
      history,
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
