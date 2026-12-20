import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { currentMonth, monthBounds } from "@/lib/format";

export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get("month") || currentMonth();
  const { from, to } = monthBounds(month);

  const budgets = await query<{ id: number; month: string; category: string; amount: string; carryover: boolean }>(
    `SELECT id, month, category, amount::text, carryover
     FROM budgets WHERE month = $1 ORDER BY CASE WHEN category = '' THEN 0 ELSE 1 END, category ASC`,
    [month]
  );

  const spentRows = await query<{ category: string; total: string }>(
    `SELECT category, COALESCE(SUM(amount), 0)::text AS total
     FROM transactions
     WHERE type = 'expense' AND txn_date >= $1::date AND txn_date <= $2::date
     GROUP BY category`,
    [from, to]
  );
  const spentMap: Record<string, number> = {};
  let totalSpent = 0;
  for (const r of spentRows) {
    spentMap[r.category] = Number(r.total);
    totalSpent += Number(r.total);
  }

  const items = budgets.map((b) => {
    const budgetAmt = Number(b.amount);
    const spent = b.category === "" ? totalSpent : spentMap[b.category] || 0;
    return {
      id: b.id,
      month: b.month,
      category: b.category,
      budget: budgetAmt,
      spent,
      remaining: budgetAmt - spent,
      pct: budgetAmt > 0 ? (spent / budgetAmt) * 100 : 0,
      carryover: b.carryover,
    };
  });

  const months = await query<{ month: string }>(`SELECT DISTINCT month FROM budgets ORDER BY month DESC`);

  return NextResponse.json({ month, totalSpent, items, availableMonths: months.map((m) => m.month) });
}

export async function POST(req: NextRequest) {
  try {
    const b = await req.json();
    const month = String(b.month || currentMonth());
    const category = String(b.category || "");
    const amount = Number(b.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      return NextResponse.json({ error: "Invalid amount" }, { status: 400 });
    }
    const row = await queryOne(
      `INSERT INTO budgets (month, category, amount, carryover, ledger_id)
       VALUES ($1,$2,$3,$4,1)
       ON CONFLICT (month, category, ledger_id)
       DO UPDATE SET amount = EXCLUDED.amount, carryover = EXCLUDED.carryover, updated_at = NOW()
       RETURNING *`,
      [month, category, amount, Boolean(b.carryover)]
    );
    return NextResponse.json(row, { status: 201 });
  } catch (e) {
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
