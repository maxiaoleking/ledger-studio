import { NextRequest, NextResponse } from "next/server";
import { queryOne } from "@/lib/db";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const row = await queryOne(
    `SELECT t.id, t.type, t.amount::float8 AS amount, t.txn_date::text AS txn_date,
            t.category, t.subcategory, t.note, t.payment_method, t.counterparty,
            t.description, t.source, t.account_id, t.transfer_account_id, t.transfer_counterparty
     FROM transactions t WHERE t.id = $1`,
    [Number(id)]
  );
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json(row);
}

export async function PUT(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await req.json();
    const row = await queryOne(
      `UPDATE transactions
       SET type = COALESCE($2, type),
           amount = COALESCE($3, amount),
           txn_date = COALESCE($4::date, txn_date),
           category = COALESCE($5, category),
           subcategory = COALESCE($6, subcategory),
           note = COALESCE($7, note),
           payment_method = COALESCE($8, payment_method),
           counterparty = COALESCE($9, counterparty),
           description = COALESCE($10, description),
           account_id = CASE WHEN $11::boolean THEN $12::int ELSE account_id END,
           transfer_account_id = CASE WHEN $13::boolean THEN $14::int ELSE transfer_account_id END,
           transfer_counterparty = COALESCE($15, transfer_counterparty),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id, type, amount::float8 AS amount, txn_date::text AS txn_date, category, note, account_id, transfer_account_id`,
      [
        Number(id),
        body.type ?? null,
        body.amount !== undefined ? Number(body.amount) : null,
        body.txn_date ?? null,
        body.category ?? null,
        body.subcategory ?? null,
        body.note ?? null,
        body.payment_method ?? null,
        body.counterparty ?? null,
        body.description ?? null,
        "account_id" in body,
        body.account_id ? Number(body.account_id) : null,
        "transfer_account_id" in body,
        body.transfer_account_id ? Number(body.transfer_account_id) : null,
        body.transfer_counterparty ?? null,
      ]
    );
    if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
    return NextResponse.json(row);
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

export async function DELETE(
  _req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const row = await queryOne(`DELETE FROM transactions WHERE id = $1 RETURNING id`, [Number(id)]);
  if (!row) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ deleted: true, id: Number(id) });
}
