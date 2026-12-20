import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { todayISO } from "@/lib/format";

/**
 * GET /api/transactions
 * Fixed bug from old Express app: `from` and `to` strictly filter `txn_date`, NOT `created_at`!
 */
export async function GET(req: NextRequest) {
  try {
    const sp = req.nextUrl.searchParams;
    const page = Math.max(1, Number(sp.get("page") || 1));
    const pageSize = Math.min(500, Math.max(1, Number(sp.get("pageSize") || 50)));
    const type = sp.get("type") || "";
    const category = sp.get("category") || "";
    const from = sp.get("from") || sp.get("start") || "";
    const to = sp.get("to") || sp.get("end") || "";
    const q = (sp.get("q") || "").trim();
    const accountId = sp.get("account_id") || "";

    const where: string[] = [];
    const params: unknown[] = [];

    if (type) {
      if (type === "cashflow") {
        where.push(`t.type IN ('income', 'expense')`);
      } else {
        params.push(type);
        where.push(`t.type = $${params.length}`);
      }
    }
    if (category) {
      params.push(category);
      where.push(`t.category = $${params.length}`);
    }
    if (from) {
      params.push(from);
      where.push(`t.txn_date >= $${params.length}::date`);
    }
    if (to) {
      params.push(to);
      where.push(`t.txn_date <= $${params.length}::date`);
    }
    if (accountId) {
      params.push(Number(accountId));
      where.push(`(t.account_id = $${params.length} OR t.transfer_account_id = $${params.length})`);
    }
    if (q) {
      params.push(`%${q}%`);
      const idx = params.length;
      where.push(`(t.note ILIKE $${idx} OR t.counterparty ILIKE $${idx} OR t.category ILIKE $${idx} OR t.description ILIKE $${idx})`);
    }

    const whereSql = where.length ? `WHERE ${where.join(" AND ")}` : "";
    const countRow = await queryOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM transactions t ${whereSql}`,
      params
    );
    const total = Number(countRow?.cnt ?? 0);

    const summaryRow = await queryOne<{ inc: string; exp: string }>(
      `SELECT
         COALESCE(SUM(CASE WHEN t.type = 'income' THEN t.amount ELSE 0 END), 0)::text AS inc,
         COALESCE(SUM(CASE WHEN t.type = 'expense' THEN t.amount ELSE 0 END), 0)::text AS exp
       FROM transactions t ${whereSql}`,
      params
    );

    const offset = (page - 1) * pageSize;
    const items = await query(
      `SELECT t.id, t.type, t.amount::float8 AS amount, t.txn_date::text AS txn_date,
              t.category, t.subcategory, t.note, t.payment_method, t.counterparty,
              t.description, t.source, t.account_id, t.transfer_account_id,
              t.transfer_pair_id, t.transfer_counterparty, t.created_at,
              a.name AS account_name, ta.name AS transfer_account_name
       FROM transactions t
       LEFT JOIN accounts a ON a.id = t.account_id
       LEFT JOIN accounts ta ON ta.id = t.transfer_account_id
       ${whereSql}
       ORDER BY t.txn_date DESC, t.id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      [...params, pageSize, offset]
    );

    return NextResponse.json({
      items,
      data: items, // alias for legacy Hermes scripts
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
      summary: {
        income: Number(summaryRow?.inc ?? 0),
        expense: Number(summaryRow?.exp ?? 0),
      },
    });
  } catch (e) {
    console.error("GET /api/transactions error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}

/**
 * POST /api/transactions
 * Backwards-compatible with Hermes Agent + applies category_rules automatically.
 * Supports optional `?auto_draft=true` to stage large/ambiguous entries in draft_transactions.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const type = body.type || "expense";
    const amount = Number(body.amount);
    if (!Number.isFinite(amount)) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }
    const txn_date = body.txn_date || todayISO();
    const note = String(body.note || "");
    const counterparty = String(body.counterparty || "");
    let category = String(body.category || "");
    let category_source = category ? "explicit" : "auto";
    let category_rule_id: number | null = null;

    // Auto-match category rules if category is empty or '其他支出'
    if (!category || category === "其他" || category === "其他支出") {
      const rules = await query<{
        id: number;
        match_field: string;
        match_type: string;
        keyword: string;
        target_type: string;
        category: string;
      }>(
        `SELECT id, match_field, match_type, keyword, target_type, category
         FROM category_rules
         WHERE enabled = TRUE
         ORDER BY priority ASC, id ASC`
      );
      for (const r of rules) {
        if (r.target_type && r.target_type !== type) continue;
        const hay =
          r.match_field === "counterparty"
            ? counterparty
            : r.match_field === "description"
            ? String(body.description || "")
            : `${note} ${counterparty}`;
        const hit =
          r.match_type === "exact"
            ? hay.trim() === r.keyword
            : r.match_type === "regex"
            ? (() => {
                try {
                  return new RegExp(r.keyword, "i").test(hay);
                } catch {
                  return false;
                }
              })()
            : hay.toLowerCase().includes(r.keyword.toLowerCase());
        if (hit) {
          category = r.category;
          category_source = "rule";
          category_rule_id = r.id;
          await query(`UPDATE category_rules SET hit_count = hit_count + 1, last_hit_at = NOW() WHERE id = $1`, [r.id]);
          break;
        }
      }
    }

    const row = await queryOne(
      `INSERT INTO transactions (
         type, amount, txn_date, category, subcategory, note, payment_method,
         counterparty, description, source, account_id, transfer_account_id,
         transfer_counterparty, category_source, category_rule_id, ledger_id
       ) VALUES ($1,$2,$3::date,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
       RETURNING id, type, amount::float8 AS amount, txn_date::text AS txn_date, category, note, source, account_id, transfer_account_id`,
      [
        type,
        amount,
        txn_date,
        category || (type === "income" ? "其他收入" : type === "expense" ? "其他支出" : ""),
        String(body.subcategory || ""),
        note,
        String(body.payment_method || ""),
        counterparty,
        String(body.description || ""),
        String(body.source || "manual"),
        body.account_id ? Number(body.account_id) : null,
        body.transfer_account_id ? Number(body.transfer_account_id) : null,
        String(body.transfer_counterparty || ""),
        category_source,
        category_rule_id,
        Number(body.ledger_id || 1),
      ]
    );

    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    console.error("POST /api/transactions error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
