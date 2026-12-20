import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const status = req.nextUrl.searchParams.get("status") || "pending";
    const limit = Math.min(200, Math.max(1, Number(req.nextUrl.searchParams.get("limit") || 100)));

    const items = await query(
      `SELECT id, status, kind, payload, confidence::float8 AS confidence,
              reason, raw_message, telegram_chat_id, telegram_message_id,
              posted_txn_id, posted_snapshot_id, created_at, resolved_at
       FROM draft_transactions
       WHERE ($1 = 'all' OR status = $1)
       ORDER BY created_at DESC, id DESC
       LIMIT $2`,
      [status, limit]
    );
    const pending = await queryOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM draft_transactions WHERE status = 'pending'`
    );
    return NextResponse.json({
      items,
      pendingCount: Number(pending?.cnt ?? 0),
    });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const row = await queryOne(
      `INSERT INTO draft_transactions (
         kind, payload, confidence, reason, raw_message, telegram_chat_id, telegram_message_id
       ) VALUES ($1, $2::jsonb, $3, $4, $5, $6, $7)
       RETURNING id, status, kind, payload, confidence::float8 AS confidence, reason, created_at`,
      [
        body.kind || "transaction",
        JSON.stringify(body.payload || {}),
        Number(body.confidence ?? 0.5),
        String(body.reason || "needs_review"),
        String(body.raw_message || ""),
        body.telegram_chat_id ? String(body.telegram_chat_id) : null,
        body.telegram_message_id ? String(body.telegram_message_id) : null,
      ]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
