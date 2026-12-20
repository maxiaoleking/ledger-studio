import { NextRequest, NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET(req: NextRequest) {
  const months = Math.min(24, Math.max(3, Number(req.nextUrl.searchParams.get("months") || 12)));

  const monthly = await query<{ m: string; income: string; expense: string; transfer: string }>(
    `SELECT TO_CHAR(txn_date, 'YYYY-MM') AS m,
            COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::text AS income,
            COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::text AS expense,
            COALESCE(SUM(CASE WHEN type = 'transfer' THEN amount ELSE 0 END), 0)::text AS transfer
     FROM transactions
     GROUP BY 1
     ORDER BY 1 DESC
     LIMIT $1`,
    [months]
  );

  const byCategory = await query<{ category: string; total: string; cnt: string }>(
    `SELECT COALESCE(NULLIF(category, ''), '未分类') AS category,
            COALESCE(SUM(amount), 0)::text AS total,
            COUNT(*)::text AS cnt
     FROM transactions
     WHERE type = 'expense'
     GROUP BY 1
     ORDER BY SUM(amount) DESC
     LIMIT 12`
  );

  const wealthCurve = await query<{ snapshot_date: string; total: string }>(
    `SELECT snapshot_date::text AS snapshot_date, SUM(market_value)::text AS total
     FROM wealth_snapshots
     GROUP BY snapshot_date
     ORDER BY snapshot_date ASC`
  );

  return NextResponse.json({
    monthly: monthly
      .reverse()
      .map((r) => ({
        month: r.m,
        income: Number(r.income),
        expense: Number(r.expense),
        balance: Number(r.income) - Number(r.expense),
        transfer: Number(r.transfer),
      })),
    byCategory: byCategory.map((r) => ({
      category: r.category,
      amount: Number(r.total),
      count: Number(r.cnt),
    })),
    wealthCurve: wealthCurve.map((r) => ({
      date: r.snapshot_date,
      total: Number(r.total),
    })),
  });
}
