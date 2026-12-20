import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";
import { todayISO } from "@/lib/format";

export async function POST(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { action, payloadOverride } = await req.json();
    const draft = await queryOne<{
      id: number;
      status: string;
      kind: string;
      payload: Record<string, unknown>;
    }>(`SELECT id, status, kind, payload FROM draft_transactions WHERE id = $1`, [Number(id)]);

    if (!draft) return NextResponse.json({ error: "Draft not found" }, { status: 404 });
    if (draft.status !== "pending") {
      return NextResponse.json({ error: `Draft already ${draft.status}` }, { status: 409 });
    }

    if (action === "reject") {
      await queryOne(
        `UPDATE draft_transactions SET status = 'rejected', resolved_at = NOW() WHERE id = $1 RETURNING id`,
        [draft.id]
      );
      return NextResponse.json({ ok: true, status: "rejected" });
    }

    if (action === "approve") {
      const p = { ...draft.payload, ...(payloadOverride || {}) };
      if (draft.kind === "snapshot") {
        const snap = await queryOne<{ id: number }>(
          `INSERT INTO wealth_snapshots (
             account_id, snapshot_date, market_value, cost_basis, holding_pnl,
             holding_pnl_pct, cumulative_pnl, daily_pnl, source, note
           ) VALUES ($1,$2::date,$3,$4,$5,$6,$7,$8,'telegram_confirmed',$9)
           RETURNING id`,
          [
            Number(p.account_id),
            String(p.snapshot_date || todayISO()),
            Number(p.market_value || 0),
            p.cost_basis !== undefined ? Number(p.cost_basis) : null,
            p.holding_pnl !== undefined ? Number(p.holding_pnl) : null,
            p.holding_pnl_pct !== undefined ? Number(p.holding_pnl_pct) : null,
            p.cumulative_pnl !== undefined ? Number(p.cumulative_pnl) : null,
            p.daily_pnl !== undefined ? Number(p.daily_pnl) : null,
            String(p.note || ""),
          ]
        );
        await queryOne(
          `UPDATE draft_transactions SET status = 'approved', posted_snapshot_id = $2, resolved_at = NOW() WHERE id = $1`,
          [draft.id, snap?.id ?? null]
        );
        return NextResponse.json({ ok: true, status: "approved", posted_snapshot_id: snap?.id });
      }

      const txn = await queryOne<{ id: number }>(
        `INSERT INTO transactions (
           type, amount, txn_date, category, note, counterparty,
           source, account_id, transfer_account_id, transfer_counterparty
         ) VALUES ($1,$2,$3::date,$4,$5,$6,'telegram_confirmed',$7,$8,$9)
         RETURNING id`,
        [
          String(p.type || (draft.kind === "transfer" ? "transfer" : "expense")),
          Number(p.amount || 0),
          String(p.txn_date || todayISO()),
          String(p.category || ""),
          String(p.note || ""),
          String(p.counterparty || ""),
          p.account_id ? Number(p.account_id) : null,
          p.transfer_account_id ? Number(p.transfer_account_id) : null,
          String(p.transfer_counterparty || ""),
        ]
      );
      await queryOne(
        `UPDATE draft_transactions SET status = 'approved', posted_txn_id = $2, resolved_at = NOW() WHERE id = $1`,
        [draft.id, txn?.id ?? null]
      );
      return NextResponse.json({ ok: true, status: "approved", posted_txn_id: txn?.id });
    }

    return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
