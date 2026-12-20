import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

export async function GET() {
  try {
    const accounts = await query(
      `SELECT a.id, a.name, a.kind, a.subtype, a.platform,
              a.opening_balance::float8 AS opening_balance,
              a.credit_limit::float8 AS credit_limit,
              a.bill_day, a.due_day, a.icon, a.color,
              a.include_net_worth, a.archived, a.sort_order,
              a.statement_amount::float8 AS statement_amount,
              a.statement_date::text AS statement_date,
              (SELECT COUNT(*)::int FROM transactions t WHERE t.account_id = a.id OR t.transfer_account_id = a.id) AS txn_count,
              (SELECT s.market_value::float8 FROM wealth_snapshots s WHERE s.account_id = a.id ORDER BY s.snapshot_date DESC, s.id DESC LIMIT 1) AS latest_market_value,
              (SELECT s.snapshot_date::text FROM wealth_snapshots s WHERE s.account_id = a.id ORDER BY s.snapshot_date DESC, s.id DESC LIMIT 1) AS latest_snapshot_date
       FROM accounts a
       WHERE a.archived = FALSE
       ORDER BY a.kind ASC, a.platform ASC, a.sort_order ASC, a.id ASC`
    );
    return NextResponse.json({ items: accounts });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const row = await queryOne(
      `INSERT INTO accounts (name, kind, subtype, platform, opening_balance, credit_limit, bill_day, due_day, include_net_worth)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
       RETURNING *`,
      [
        String(b.name).trim(),
        b.kind || "asset",
        b.subtype || "bank",
        b.platform || "",
        Number(b.opening_balance || 0),
        b.credit_limit !== undefined && b.credit_limit !== "" ? Number(b.credit_limit) : null,
        b.bill_day ? Number(b.bill_day) : null,
        b.due_day ? Number(b.due_day) : null,
        b.include_net_worth !== false,
      ]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
