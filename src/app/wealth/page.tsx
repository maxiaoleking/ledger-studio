"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import EChartBox from "@/components/EChartBox";
import Modal from "@/components/Modal";
import { fmtMoney, fmtPct, todayISO } from "@/lib/format";
import { Plus, TrendingUp } from "lucide-react";

interface WealthAccount {
  id: number;
  name: string;
  platform: string;
  latest_market_value: number | null;
  holding_pnl: number | null;
  holding_pnl_pct: number | null;
  cumulative_pnl: number | null;
  daily_pnl: number | null;
  latest_date: string | null;
  last_note: string | null;
}

interface WealthData {
  totalValue: number;
  totalCumPnl: number;
  totalHoldingPnl: number;
  platforms: {
    platform: string;
    totalValue: number;
    totalCumPnl: number;
    totalHoldingPnl: number;
    accounts: WealthAccount[];
  }[];
  accounts: WealthAccount[];
  history: {
    id: number;
    account_name: string;
    platform: string;
    snapshot_date: string;
    market_value: number;
    holding_pnl: number | null;
    cumulative_pnl: number | null;
    daily_pnl: number | null;
    note: string;
  }[];
}

export default function WealthPage() {
  const [data, setData] = useState<WealthData | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    account_id: "",
    snapshot_date: todayISO(),
    market_value: "",
    holding_pnl: "",
    holding_pnl_pct: "",
    cumulative_pnl: "",
    daily_pnl: "",
    note: "",
  });

  const load = useCallback(() => {
    fetch("/api/wealth")
      .then((r) => r.json())
      .then((d) => setData(d));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const allocOption = useMemo(() => {
    const ps = (data?.platforms || []).filter((p) => p.totalValue > 0);
    return {
      tooltip: { trigger: "item", formatter: "{b}: ¥{c} ({d}%)" },
      legend: { bottom: 0, textStyle: { fontSize: 12 } },
      series: [
        {
          type: "pie",
          radius: ["45%", "72%"],
          center: ["50%", "44%"],
          itemStyle: { borderRadius: 6, borderWidth: 2, borderColor: "transparent" },
          label: { show: false },
          data: ps.map((p) => ({ name: p.platform, value: Number(p.totalValue.toFixed(2)) })),
        },
      ],
    };
  }, [data]);

  const barOption = useMemo(() => {
    const accs = (data?.accounts || []).filter((a) => (a.latest_market_value ?? 0) > 0);
    return {
      tooltip: { trigger: "axis" },
      grid: { left: 130, right: 24, top: 16, bottom: 28 },
      xAxis: { type: "value" },
      yAxis: {
        type: "category",
        data: accs.map((a) => a.name).reverse(),
        axisLabel: { fontSize: 11 },
      },
      series: [
        {
          type: "bar",
          data: accs.map((a) => Number((a.latest_market_value ?? 0).toFixed(2))).reverse(),
          itemStyle: { color: "#2563eb", borderRadius: [0, 5, 5, 0] },
          barMaxWidth: 20,
        },
      ],
    };
  }, [data]);

  const saveSnap = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/wealth/snapshots", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setModalOpen(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">理财持仓与净值快照</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            独立追踪雪球 / 支付宝 / 有知有行等账户市值、持有收益与累计收益，不污染日常收支
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setForm({
              account_id: data?.accounts[0]?.id ? String(data.accounts[0].id) : "",
              snapshot_date: todayISO(),
              market_value: "",
              holding_pnl: "",
              holding_pnl_pct: "",
              cumulative_pnl: "",
              daily_pnl: "",
              note: "",
            });
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          记录市值快照
        </button>
      </div>

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="card p-5">
          <div className="text-xs text-[var(--text-muted)] flex items-center justify-between">
            <span>理财总市值 (快照)</span>
            <TrendingUp className="h-4 w-4 text-[var(--accent)]" />
          </div>
          <div className="mt-2 text-2xl font-semibold tabular-nums">
            {data ? fmtMoney(data.totalValue) : "—"}
          </div>
          <div className="mt-1 text-xs text-[var(--text-muted)]">
            共 {data?.accounts.length || 0} 个理财账户
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs text-[var(--text-muted)]">累计收益 (已记录快照)</div>
          <div
            className="mt-2 text-2xl font-semibold tabular-nums"
            style={{ color: (data?.totalCumPnl ?? 0) >= 0 ? "var(--income)" : "var(--expense)" }}
          >
            {data ? fmtMoney(data.totalCumPnl, true) : "—"}
          </div>
        </div>
        <div className="card p-5">
          <div className="text-xs text-[var(--text-muted)]">持有盈亏 (已记录快照)</div>
          <div
            className="mt-2 text-2xl font-semibold tabular-nums"
            style={{ color: (data?.totalHoldingPnl ?? 0) >= 0 ? "var(--income)" : "var(--expense)" }}
          >
            {data ? fmtMoney(data.totalHoldingPnl, true) : "—"}
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="card p-5">
          <h2 className="text-sm font-semibold mb-2">平台配置占比</h2>
          <EChartBox option={allocOption} height={260} />
        </div>
        <div className="card p-5 lg:col-span-2">
          <h2 className="text-sm font-semibold mb-2">各账户最新市值对比</h2>
          <EChartBox option={barOption} height={260} />
        </div>
      </div>

      {/* Grouped Platform Cards */}
      <div className="space-y-4">
        {(data?.platforms || []).map((plat) => (
          <div key={plat.platform} className="card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5 bg-[var(--surface-muted)]/60 border-b border-[var(--border)]">
              <div className="font-semibold text-sm">{plat.platform}</div>
              <div className="flex gap-4 text-xs tabular-nums">
                <span>市值：{fmtMoney(plat.totalValue)}</span>
                <span style={{ color: plat.totalCumPnl >= 0 ? "var(--income)" : "var(--expense)" }}>
                  累计：{fmtMoney(plat.totalCumPnl, true)}
                </span>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--text-muted)]">
                    <th className="py-2.5 px-5 font-medium">账户</th>
                    <th className="py-2.5 px-3 font-medium">最新快照日期</th>
                    <th className="py-2.5 px-3 text-right font-medium">最新市值</th>
                    <th className="py-2.5 px-3 text-right font-medium">持有收益</th>
                    <th className="py-2.5 px-3 text-right font-medium">累计收益</th>
                    <th className="py-2.5 px-5 text-right font-medium">日收益</th>
                  </tr>
                </thead>
                <tbody>
                  {plat.accounts.map((a) => (
                    <tr key={a.id} className="border-b border-[var(--border)] last:border-0">
                      <td className="py-3 px-5 font-medium">{a.name}</td>
                      <td className="py-3 px-3 text-xs text-[var(--text-muted)] tabular-nums">
                        {a.latest_date || "暂无快照"}
                      </td>
                      <td className="py-3 px-3 text-right font-semibold tabular-nums">
                        {a.latest_market_value !== null ? fmtMoney(a.latest_market_value) : "—"}
                      </td>
                      <td
                        className="py-3 px-3 text-right tabular-nums text-xs"
                        style={{ color: (a.holding_pnl ?? 0) >= 0 ? "var(--income)" : "var(--expense)" }}
                      >
                        {a.holding_pnl !== null ? fmtMoney(a.holding_pnl, true) : "—"}
                        {a.holding_pnl_pct !== null ? ` (${fmtPct(a.holding_pnl_pct)})` : ""}
                      </td>
                      <td
                        className="py-3 px-3 text-right tabular-nums text-xs"
                        style={{ color: (a.cumulative_pnl ?? 0) >= 0 ? "var(--income)" : "var(--expense)" }}
                      >
                        {a.cumulative_pnl !== null ? fmtMoney(a.cumulative_pnl, true) : "—"}
                      </td>
                      <td
                        className="py-3 px-5 text-right tabular-nums text-xs"
                        style={{ color: (a.daily_pnl ?? 0) >= 0 ? "var(--income)" : "var(--expense)" }}
                      >
                        {a.daily_pnl !== null ? fmtMoney(a.daily_pnl, true) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ))}
      </div>

      {/* Add Snapshot Modal */}
      <Modal open={modalOpen} title="记录理财市值快照" onClose={() => setModalOpen(false)}>
        <form onSubmit={saveSnap} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">理财账户</label>
              <select
                required
                className="select w-full"
                value={form.account_id}
                onChange={(e) => setForm({ ...form, account_id: e.target.value })}
              >
                {(data?.accounts || []).map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">快照日期</label>
              <input
                type="date"
                required
                className="input w-full"
                value={form.snapshot_date}
                onChange={(e) => setForm({ ...form, snapshot_date: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">当前市值 (¥)</label>
              <input
                type="number"
                step="0.01"
                required
                className="input w-full tabular-nums"
                value={form.market_value}
                onChange={(e) => setForm({ ...form, market_value: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">累计收益 (¥)</label>
              <input
                type="number"
                step="0.01"
                className="input w-full tabular-nums"
                value={form.cumulative_pnl}
                onChange={(e) => setForm({ ...form, cumulative_pnl: e.target.value })}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">持有收益</label>
              <input
                type="number"
                step="0.01"
                className="input w-full tabular-nums"
                value={form.holding_pnl}
                onChange={(e) => setForm({ ...form, holding_pnl: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">收益率 (%)</label>
              <input
                type="number"
                step="0.01"
                className="input w-full tabular-nums"
                value={form.holding_pnl_pct}
                onChange={(e) => setForm({ ...form, holding_pnl_pct: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">日收益</label>
              <input
                type="number"
                step="0.01"
                className="input w-full tabular-nums"
                value={form.daily_pnl}
                onChange={(e) => setForm({ ...form, daily_pnl: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">备注</label>
            <input
              type="text"
              className="input w-full"
              placeholder="如：支付宝截图对账"
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              保存快照
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
