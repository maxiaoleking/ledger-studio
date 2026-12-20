import { NextRequest, NextResponse } from "next/server";
import { query, queryOne } from "@/lib/db";
import { currentMonth, monthBounds } from "@/lib/format";

export async function GET(req: NextRequest) {
  try {
    const month = req.nextUrl.searchParams.get("month") || currentMonth();
    const { from, to } = monthBounds(month);

    // 1. Strict cashflow summary (ONLY income & expense, excludes transfer & adjustment!)
    const flowRows = await query<{ type: string; total: string; cnt: string }>(
      `SELECT type, COALESCE(SUM(amount), 0)::text AS total, COUNT(*)::text AS cnt
       FROM transactions
       WHERE txn_date >= $1::date AND txn_date <= $2::date
         AND type IN ('income', 'expense')
       GROUP BY type`,
      [from, to]
    );
    const monthIncome = Number(flowRows.find((r) => r.type === "income")?.total ?? 0);
    const monthExpense = Number(flowRows.find((r) => r.type === "expense")?.total ?? 0);
    const monthBalance = monthIncome - monthExpense;

    // 2. Non-cashflow summary (transfers & adjustments shown separately)
    const nonFlowRows = await query<{ type: string; total: string; cnt: string }>(
      `SELECT type, COALESCE(SUM(amount), 0)::text AS total, COUNT(*)::text AS cnt
       FROM transactions
       WHERE txn_date >= $1::date AND txn_date <= $2::date
         AND type IN ('transfer', 'adjustment')
       GROUP BY type`,
      [from, to]
    );
    const monthTransfer = Number(nonFlowRows.find((r) => r.type === "transfer")?.total ?? 0);
    const monthAdjustment = Number(nonFlowRows.find((r) => r.type === "adjustment")?.total ?? 0);

    // 3. Cumulative cashflow balance (income - expense across all time)
    const cumRow = await queryOne<{ net: string }>(
      `SELECT (
         COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) -
         COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)
       )::text AS net
       FROM transactions`
    );
    const cumulativeCashflow = Number(cumRow?.net ?? 0);

    // 4. Latest wealth / investment market value (from latest snapshot per account)
    const wealthRows = await query<{
      account_id: number;
      name: string;
      platform: string;
      market_value: string;
      holding_pnl: string | null;
      cumulative_pnl: string | null;
      snapshot_date: string;
    }>(
      `SELECT DISTINCT ON (s.account_id)
         s.account_id, a.name, a.platform,
         s.market_value::text, s.holding_pnl::text, s.cumulative_pnl::text, s.snapshot_date::text
       FROM wealth_snapshots s
       JOIN accounts a ON a.id = s.account_id
       WHERE a.archived = FALSE
       ORDER BY s.account_id, s.snapshot_date DESC, s.id DESC`
    );
    const totalWealth = wealthRows.reduce((s, r) => s + Number(r.market_value ?? 0), 0);

    // 5. Liabilities summary
    const liabRows = await query<{ opening_balance: string; subtype: string }>(
      `SELECT opening_balance::text, subtype FROM accounts WHERE kind = 'liability' AND archived = FALSE`
    );
    const totalLiability = liabRows.reduce((s, r) => s + Number(r.opening_balance ?? 0), 0);

    // 6. Expense category breakdown for selected month
    const catBreakdown = await query<{ category: string; total: string; cnt: string }>(
      `SELECT COALESCE(NULLIF(category, ''), '未分类') AS category,
              COALESCE(SUM(amount), 0)::text AS total,
              COUNT(*)::text AS cnt
       FROM transactions
       WHERE type = 'expense' AND txn_date >= $1::date AND txn_date <= $2::date
       GROUP BY 1
       ORDER BY SUM(amount) DESC`,
      [from, to]
    );

    // 7. 6-month cashflow trend
    const trendRows = await query<{ m: string; income: string; expense: string }>(
      `SELECT TO_CHAR(txn_date, 'YYYY-MM') AS m,
              COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0)::text AS income,
              COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0)::text AS expense
       FROM transactions
       WHERE type IN ('income', 'expense')
         AND txn_date >= (TO_DATE($1, 'YYYY-MM') - INTERVAL '5 months')
         AND txn_date <= $2::date
       GROUP BY 1
       ORDER BY 1 ASC`,
      [month, to]
    );

    // 8. Budgets for selected month
    const budgetRows = await query<{ category: string; amount: string }>(
      `SELECT category, amount::text FROM budgets WHERE month = $1`,
      [month]
    );
    const totalBudget = Number(budgetRows.find((b) => b.category === "")?.amount ?? 0);

    // 9. Recent daily cashflow transactions (strictly income/expense, separate from adjustments!)
    const recentCashflow = await query(
      `SELECT t.id, t.type, t.amount::float8 AS amount, t.txn_date::text AS txn_date,
              t.category, t.note, t.source, a.name AS account_name
       FROM transactions t
       LEFT JOIN accounts a ON a.id = t.account_id
       WHERE t.type IN ('income', 'expense')
       ORDER BY t.txn_date DESC, t.id DESC
       LIMIT 8`
    );

    // 10. Pending Telegram/Hermes drafts count
    const draftRow = await queryOne<{ cnt: string }>(
      `SELECT COUNT(*)::text AS cnt FROM draft_transactions WHERE status = 'pending'`
    );

    // 11. Other expense alert (data health)
    const otherRow = catBreakdown.find((c) => c.category === "其他支出");
    const otherExpense = Number(otherRow?.total ?? 0);
    const otherPct = monthExpense > 0 ? (otherExpense / monthExpense) * 100 : 0;

    return NextResponse.json({
      month,
      kpis: {
        monthIncome,
        monthExpense,
        monthBalance,
        monthTransfer,
        monthAdjustment,
        cumulativeCashflow,
        totalWealth,
        totalLiability,
        netWorthApprox: totalWealth + Math.max(0, cumulativeCashflow) - totalLiability,
        totalBudget,
        pendingDrafts: Number(draftRow?.cnt ?? 0),
      },
      dataHealth: {
        otherExpense,
        otherPct,
        otherCount: Number(otherRow?.cnt ?? 0),
      },
      categoryBreakdown: catBreakdown.map((r) => ({
        category: r.category,
        amount: Number(r.total),
        count: Number(r.cnt),
        pct: monthExpense > 0 ? (Number(r.total) / monthExpense) * 100 : 0,
      })),
      trend: trendRows.map((r) => ({
        month: r.m,
        income: Number(r.income),
        expense: Number(r.expense),
        balance: Number(r.income) - Number(r.expense),
      })),
      recentCashflow,
      wealthSummary: {
        totalMarketValue: totalWealth,
        accountCount: wealthRows.length,
        latestDate: wealthRows.map((r) => r.snapshot_date).sort().pop() || null,
      },
    });
  } catch (e) {
    console.error("dashboard error:", e);
    return NextResponse.json({ error: String(e) }, { status: 500 });
  }
}
