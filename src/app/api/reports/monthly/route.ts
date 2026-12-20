import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";
import { currentMonth, monthBounds } from "@/lib/format";

/**
 * Structured monthly report endpoint specifically designed for Hermes Agent / Telegram!
 * Strictly separates cashflow (income/expense) from transfers & market-value adjustments.
 */
export async function GET(req: NextRequest) {
  const month = req.nextUrl.searchParams.get("month") || currentMonth();
  const { from, to } = monthBounds(month);

  const totals = await query<{ type: string; total: string; cnt: string }>(
    `SELECT type, COALESCE(SUM(amount), 0)::text AS total, COUNT(*)::text AS cnt
     FROM transactions
     WHERE txn_date >= $1::date AND txn_date <= $2::date
     GROUP BY type`,
    [from, to]
  );

  const get = (t: string) => {
    const r = totals.find((x) => x.type === t);
    return { total: Number(r?.total ?? 0), count: Number(r?.cnt ?? 0) };
  };

  const income = get("income");
  const expense = get("expense");
  const transfer = get("transfer");
  const adjustment = get("adjustment");

  const categories = await query<{ category: string; total: string; cnt: string }>(
    `SELECT COALESCE(NULLIF(category, ''), '未分类') AS category,
            COALESCE(SUM(amount), 0)::text AS total,
            COUNT(*)::text AS cnt
     FROM transactions
     WHERE type = 'expense' AND txn_date >= $1::date AND txn_date <= $2::date
     GROUP BY 1
     ORDER BY SUM(amount) DESC`,
    [from, to]
  );

  return NextResponse.json({
    month,
    range: { from, to },
    cashflow: {
      income: income.total,
      expense: expense.total,
      balance: Number((income.total - expense.total).toFixed(2)),
      incomeCount: income.count,
      expenseCount: expense.count,
    },
    nonCashflow: {
      transfer: transfer.total,
      transferCount: transfer.count,
      adjustment: adjustment.total,
      adjustmentCount: adjustment.count,
    },
    expenseByCategory: categories.map((c) => ({
      category: c.category,
      amount: Number(c.total),
      count: Number(c.cnt),
      pct: expense.total > 0 ? Number(((Number(c.total) / expense.total) * 100).toFixed(1)) : 0,
    })),
  });
}
