"use client";

import React, { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import EChartBox from "@/components/EChartBox";
import { fmtMoney, currentMonth } from "@/lib/format";
import {
  TrendingUp,
  TrendingDown,
  Wallet,
  AlertTriangle,
  Inbox,
  ArrowRight,
  Plus,
} from "lucide-react";

interface DashboardData {
  month: string;
  kpis: {
    monthIncome: number;
    monthExpense: number;
    monthBalance: number;
    monthTransfer: number;
    monthAdjustment: number;
    cumulativeCashflow: number;
    totalWealth: number;
    totalLiability: number;
    netWorthApprox: number;
    totalBudget: number;
    pendingDrafts: number;
  };
  dataHealth: { otherExpense: number; otherPct: number; otherCount: number };
  categoryBreakdown: { category: string; amount: number; count: number; pct: number }[];
  trend: { month: string; income: number; expense: number; balance: number }[];
  recentCashflow: {
    id: number;
    type: string;
    amount: number;
    txn_date: string;
    category: string;
    note: string;
    source: string;
    account_name: string | null;
  }[];
  wealthSummary: { totalMarketValue: number; accountCount: number; latestDate: string | null };
}

export default function DashboardPage() {
  const [month, setMonth] = useState(currentMonth());
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/dashboard?month=${month}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [month]);

  const trendOption = useMemo(() => {
    const t = data?.trend || [];
    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0, textStyle: { fontSize: 12 } },
      grid: { left: 48, right: 16, top: 20, bottom: 40 },
      xAxis: { type: "category", data: t.map((x) => x.month) },
      yAxis: {
        type: "value",
        axisLabel: { formatter: (v: number) => (v >= 1000 ? `${(v / 1000).toFixed(0)}k` : `${v}`) },
      },
      series: [
        {
          name: "收入",
          type: "bar",
          data: t.map((x) => x.income),
          itemStyle: { color: "#059669", borderRadius: [5, 5, 0, 0] },
          barMaxWidth: 26,
        },
        {
          name: "支出",
          type: "bar",
          data: t.map((x) => x.expense),
          itemStyle: { color: "#dc2626", borderRadius: [5, 5, 0, 0] },
          barMaxWidth: 26,
        },
        {
          name: "结余",
          type: "line",
          smooth: true,
          data: t.map((x) => Number(x.balance.toFixed(2))),
          itemStyle: { color: "#2563eb" },
          lineStyle: { width: 2.5 },
        },
      ],
    };
  }, [data]);

  const donutOption = useMemo(() => {
    const cats = (data?.categoryBreakdown || []).slice(0, 8);
    return {
      tooltip: { trigger: "item", formatter: "{b}: ¥{c} ({d}%)" },
      legend: { bottom: 0, type: "scroll", textStyle: { fontSize: 11 } },
      series: [
        {
          type: "pie",
          radius: ["48%", "72%"],
          center: ["50%", "44%"],
          avoidLabelOverlap: true,
          itemStyle: { borderRadius: 6, borderWidth: 2, borderColor: "transparent" },
          label: { show: false },
          data: cats.map((c) => ({ name: c.category, value: Number(c.amount.toFixed(2)) })),
        },
      ],
    };
  }, [data]);

  const k = data?.kpis;
  const budgetPct = k && k.totalBudget > 0 ? Math.min(100, (k.monthExpense / k.totalBudget) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">财务总览</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            日常现金流与理财净值双视角分离展示，数据实时来自 PostgreSQL
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="input tabular-nums"
          />
          <Link href="/transactions?new=1" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            记一笔
          </Link>
        </div>
      </div>

      {/* Banners: pending drafts & data health */}
      {k && k.pendingDrafts > 0 && (
        <Link
          href="/drafts"
          className="card flex items-center justify-between p-4 border-l-4 border-l-[var(--adjust)] hover:bg-[var(--surface-muted)] transition"
        >
          <div className="flex items-center gap-3">
            <Inbox className="h-5 w-5 text-[var(--adjust)]" />
            <div>
              <div className="text-sm font-semibold">
                有 {k.pendingDrafts} 笔来自 Telegram / Hermes 的待确认草稿
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                大额、截图对账或待辨识转账已暂存，确认后才会正式入账
              </div>
            </div>
          </div>
          <span className="text-sm font-medium text-[var(--accent)] flex items-center gap-1">
            去确认 <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {data && data.dataHealth.otherPct >= 30 && (
        <Link
          href={`/transactions?type=expense&category=${encodeURIComponent("其他支出")}&from=${month}-01&to=${month}-31`}
          className="card flex items-center justify-between p-4 border-l-4 border-l-[var(--expense)] hover:bg-[var(--surface-muted)] transition"
        >
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-[var(--expense)]" />
            <div>
              <div className="text-sm font-semibold">
                本月「其他支出」占比高达 {data.dataHealth.otherPct.toFixed(1)}%（
                {fmtMoney(data.dataHealth.otherExpense)} · {data.dataHealth.otherCount} 笔）
              </div>
              <div className="text-xs text-[var(--text-muted)]">
                可能包含应归为「转账/还款」或具体分类的历史记录，点击一键筛选并批量整理
              </div>
            </div>
          </div>
          <span className="text-sm font-medium text-[var(--accent)] flex items-center gap-1">
            去整理 <ArrowRight className="h-4 w-4" />
          </span>
        </Link>
      )}

      {/* KPI Row */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>本月收入</span>
            <TrendingUp className="h-4 w-4 text-[var(--income)]" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--income)]">
            {loading || !k ? "—" : fmtMoney(k.monthIncome)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">仅计入真实现金流入</div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>本月支出</span>
            <TrendingDown className="h-4 w-4 text-[var(--expense)]" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums text-[var(--expense)]">
            {loading || !k ? "—" : fmtMoney(k.monthExpense)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            已排除转账 {k ? fmtMoney(k.monthTransfer) : "—"} · 调整 {k ? fmtMoney(k.monthAdjustment) : "—"}
          </div>
        </div>

        <div className="card p-5">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>本月结余</span>
            <Wallet className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div
            className="mt-2 text-2xl font-semibold tabular-nums"
            style={{ color: k && k.monthBalance >= 0 ? "var(--income)" : "var(--expense)" }}
          >
            {loading || !k ? "—" : fmtMoney(k.monthBalance, true)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            累计现金流结余 {k ? fmtMoney(k.cumulativeCashflow) : "—"}
          </div>
        </div>

        <Link href="/wealth" className="card p-5 hover:border-[var(--border-strong)] transition">
          <div className="flex items-center justify-between text-xs font-medium text-[var(--text-muted)]">
            <span>理财总市值</span>
            <span className="text-[11px] text-[var(--accent)]">查看持仓 →</span>
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {loading || !k ? "—" : fmtMoney(k.totalWealth)}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            {data?.wealthSummary.accountCount || 0} 个账户快照 · 更新于{" "}
            {data?.wealthSummary.latestDate || "暂无"}
          </div>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5 lg:col-span-2">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">近 6 个月收支与结余趋势</h2>
            <span className="text-xs text-[var(--text-muted)]">国际色系：收入绿 / 支出红</span>
          </div>
          <EChartBox option={trendOption} height={290} />
        </div>

        <div className="card p-5">
          <div className="mb-2 flex items-center justify-between">
            <h2 className="text-sm font-semibold">本月支出分类占比</h2>
            <Link href="/analytics" className="text-xs text-[var(--accent)] hover:underline">
              详情
            </Link>
          </div>
          <EChartBox option={donutOption} height={290} />
        </div>
      </div>

      {/* Bottom Row: Budget & Recent Cashflow */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold">月度预算进度</h2>
            <Link href="/budgets" className="text-xs text-[var(--accent)] hover:underline">
              管理预算
            </Link>
          </div>
          {k && k.totalBudget > 0 ? (
            <div className="space-y-3">
              <div className="flex items-end justify-between">
                <div className="text-xl font-semibold tabular-nums">{budgetPct.toFixed(1)}%</div>
                <div className="text-xs text-[var(--text-muted)] tabular-nums">
                  {fmtMoney(k.monthExpense)} / {fmtMoney(k.totalBudget)}
                </div>
              </div>
              <div className="h-2.5 w-full rounded-full bg-[var(--surface-muted)] overflow-hidden">
                <div
                  className="h-full rounded-full transition-all"
                  style={{
                    width: `${budgetPct}%`,
                    background: budgetPct > 90 ? "var(--expense)" : "var(--income)",
                  }}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-lg bg-[var(--surface-muted)] p-4 text-xs text-[var(--text-muted)]">
              尚未为 {month} 设置总预算。
              <Link href="/budgets" className="ml-1 text-[var(--accent)] font-medium">
                立即设置 →
              </Link>
            </div>
          )}

          <div className="mt-5 space-y-2.5">
            {(data?.categoryBreakdown || []).slice(0, 5).map((c) => (
              <div key={c.category} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{c.category}</span>
                  <span className="tabular-nums text-[var(--text-secondary)]">
                    {fmtMoney(c.amount)} ({c.pct.toFixed(1)}%)
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[var(--accent)]"
                    style={{ width: `${Math.min(100, c.pct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card p-5 lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">最近日常收支流水</h2>
              <p className="text-[11px] text-[var(--text-muted)]">已与「市值调整/余额对账」分离显示</p>
            </div>
            <Link href="/transactions" className="text-xs text-[var(--accent)] hover:underline">
              查看全部 →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--text-muted)]">
                  <th className="py-2 pr-3 font-medium">日期</th>
                  <th className="py-2 pr-3 font-medium">分类</th>
                  <th className="py-2 pr-3 font-medium">说明</th>
                  <th className="py-2 pr-3 font-medium">账户</th>
                  <th className="py-2 text-right font-medium">金额</th>
                </tr>
              </thead>
              <tbody>
                {(data?.recentCashflow || []).map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-muted)]/60"
                  >
                    <td className="py-2.5 pr-3 text-xs tabular-nums text-[var(--text-muted)] whitespace-nowrap">
                      {t.txn_date}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <span
                        className="inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={{
                          background: t.type === "income" ? "var(--income-soft)" : "var(--expense-soft)",
                          color: t.type === "income" ? "var(--income)" : "var(--expense)",
                        }}
                      >
                        {t.category || (t.type === "income" ? "收入" : "支出")}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 max-w-[260px] truncate">{t.note || "—"}</td>
                    <td className="py-2.5 pr-3 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {t.account_name || "—"}
                    </td>
                    <td
                      className="py-2.5 text-right font-medium tabular-nums whitespace-nowrap"
                      style={{ color: t.type === "income" ? "var(--income)" : "var(--expense)" }}
                    >
                      {t.type === "income" ? "+" : "-"}
                      {fmtMoney(t.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
