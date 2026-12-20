import { NextRequest, NextResponse } from "next/server";
import { queryOne, query } from "@/lib/db";
import { todayISO } from "@/lib/format";
import crypto from "crypto";

export async function GET() {
  const items = await query(
    `SELECT t.id, t.amount::float8 AS amount, t.txn_date::text AS txn_date,
            t.note, t.transfer_counterparty, t.transfer_pair_id,
            a.name AS from_account, ta.name AS to_account
     FROM transactions t
     LEFT JOIN accounts a ON a.id = t.account_id
     LEFT JOIN accounts ta ON ta.id = t.transfer_account_id
     WHERE t.type = 'transfer'
     ORDER BY t.txn_date DESC, t.id DESC
     LIMIT 100`
  );
  return NextResponse.json({ items });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const amount = Number(b.amount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json({ error: "amount must be positive" }, { status: 400 });
    }
    const pairId = crypto.randomUUID();
    const row = await queryOne(
      `INSERT INTO transactions (
         type, amount, txn_date, category, note, source,
         account_id, transfer_account_id, transfer_pair_id, transfer_counterparty
       ) VALUES ('transfer',$1,$2::date,'转账',$3,$4,$5,$6,$7,$8)
       RETURNING id, type, amount::float8 AS amount, txn_date::text AS txn_date, transfer_pair_id`,
      [
        amount,
        b.txn_date || todayISO(),
        String(b.note || ""),
        String(b.source || "manual"),
        b.from_account_id ? Number(b.from_account_id) : null,
        b.to_account_id ? Number(b.to_account_id) : null,
        pairId,
        String(b.transfer_counterparty || ""),
      ]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
