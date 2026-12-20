"use client";

import React, { useEffect, useMemo, useState } from "react";
import EChartBox from "@/components/EChartBox";

interface AnalyticsData {
  monthly: { month: string; income: number; expense: number; balance: number; transfer: number }[];
  byCategory: { category: string; amount: number; count: number }[];
  wealthCurve: { date: string; total: number }[];
}

export default function AnalyticsPage() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [months, setMonths] = useState(12);

  useEffect(() => {
    fetch(`/api/analytics?months=${months}`)
      .then((r) => r.json())
      .then((d) => setData(d));
  }, [months]);

  const cashflowOption = useMemo(() => {
    const m = data?.monthly || [];
    return {
      tooltip: { trigger: "axis" },
      legend: { bottom: 0 },
      grid: { left: 56, right: 20, top: 24, bottom: 45 },
      xAxis: { type: "category", data: m.map((x) => x.month) },
      yAxis: { type: "value" },
      series: [
        { name: "收入", type: "bar", data: m.map((x) => x.income), itemStyle: { color: "#059669", borderRadius: [4, 4, 0, 0] } },
        { name: "支出", type: "bar", data: m.map((x) => x.expense), itemStyle: { color: "#dc2626", borderRadius: [4, 4, 0, 0] } },
        { name: "结余", type: "line", smooth: true, data: m.map((x) => Number(x.balance.toFixed(2))), itemStyle: { color: "#2563eb" }, lineStyle: { width: 2.5 } },
      ],
    };
  }, [data]);

  const catOption = useMemo(() => {
    const c = [...(data?.byCategory || [])].reverse();
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 100, right: 28, top: 16, bottom: 28 },
      xAxis: { type: "value" },
      yAxis: { type: "category", data: c.map((x) => x.category) },
      series: [
        {
          name: "历史累计支出",
          type: "bar",
          data: c.map((x) => Number(x.amount.toFixed(2))),
          itemStyle: { color: "#f97316", borderRadius: [0, 5, 5, 0] },
          barMaxWidth: 20,
        },
      ],
    };
  }, [data]);

  const wealthOption = useMemo(() => {
    const w = data?.wealthCurve || [];
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 60, right: 20, top: 20, bottom: 32 },
      xAxis: { type: "category", data: w.map((x) => x.date) },
      yAxis: { type: "value" },
      series: [
        {
          name: "快照总市值",
          type: "line",
          smooth: true,
          areaStyle: { opacity: 0.16 },
          data: w.map((x) => Number(x.total.toFixed(2))),
          itemStyle: { color: "#2563eb" },
        },
      ],
    };
  }, [data]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">分析报表</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            多维度收支趋势、分类排行与理财市值快照变化
          </p>
        </div>
        <select className="select" value={months} onChange={(e) => setMonths(Number(e.target.value))}>
          <option value={6}>近 6 个月</option>
          <option value={12}>近 12 个月</option>
          <option value={24}>近 24 个月</option>
        </select>
      </div>

      <div className="card p-5">
        <h2 className="text-sm font-semibold mb-2">月度收支与净结余趋势</h2>
        <EChartBox option={cashflowOption} height={320} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-2">历史支出分类 Top 12</h2>
          <EChartBox option={catOption} height={340} />
        </div>
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-2">理财市值快照曲线</h2>
          <EChartBox option={wealthOption} height={340} />
        </div>
      </div>
    </div>
  );
}
