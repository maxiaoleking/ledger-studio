"use client";

import React, { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { fmtMoney, currentMonth } from "@/lib/format";
import { Plus } from "lucide-react";

interface BudgetItem {
  id: number;
  month: string;
  category: string;
  budget: number;
  spent: number;
  remaining: number;
  pct: number;
}

export default function BudgetsPage() {
  const [month, setMonth] = useState(currentMonth());
  const [items, setItems] = useState<BudgetItem[]>([]);
  const [totalSpent, setTotalSpent] = useState(0);
  const [availableMonths, setAvailableMonths] = useState<string[]>([]);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({ category: "", amount: "" });

  const load = useCallback(() => {
    fetch(`/api/budgets?month=${month}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setTotalSpent(d.totalSpent || 0);
        setAvailableMonths(d.availableMonths || []);
      });
  }, [month]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/budgets", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ month, category: form.category, amount: Number(form.amount) }),
    });
    setModalOpen(false);
    setForm({ category: "", amount: "" });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">月度预算</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            {month} 实际生活支出合计 {fmtMoney(totalSpent)}（已自动排除转账与市值调整）
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="month"
            className="input tabular-nums"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          />
          <button className="btn btn-primary" onClick={() => setModalOpen(true)}>
            <Plus className="h-4 w-4" />
            设置预算
          </button>
        </div>
      </div>

      {availableMonths.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-[var(--text-muted)]">已设预算月份：</span>
          {availableMonths.map((m) => (
            <button
              key={m}
              onClick={() => setMonth(m)}
              className={`rounded-full px-2.5 py-1 border ${
                m === month
                  ? "bg-[var(--primary)] text-[var(--primary-fg)] border-[var(--primary)]"
                  : "border-[var(--border)] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      )}

      {items.length === 0 ? (
        <div className="card p-10 text-center text-sm text-[var(--text-muted)]">
          当前月份 ({month}) 尚未设置预算。点击右上角「设置预算」开始规划。
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((b) => {
            const over = b.spent > b.budget;
            return (
              <div key={b.id} className="card p-5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div className="font-semibold text-sm">
                    {b.category === "" ? "月度总预算" : b.category}
                  </div>
                  <div className="text-xs tabular-nums text-[var(--text-muted)]">
                    {b.pct.toFixed(1)}%
                  </div>
                </div>
                <div className="h-2.5 rounded-full bg-[var(--surface-muted)] overflow-hidden">
                  <div
                    className="h-full rounded-full transition-all"
                    style={{
                      width: `${Math.min(100, b.pct)}%`,
                      background: over ? "var(--expense)" : "var(--income)",
                    }}
                  />
                </div>
                <div className="flex justify-between text-xs tabular-nums">
                  <span>已用 {fmtMoney(b.spent)} / {fmtMoney(b.budget)}</span>
                  <span style={{ color: over ? "var(--expense)" : "var(--income)" }}>
                    {over ? `超支 ${fmtMoney(b.spent - b.budget)}` : `剩余 ${fmtMoney(b.remaining)}`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal open={modalOpen} title={`设置 ${month} 预算`} onClose={() => setModalOpen(false)}>
        <form onSubmit={save} className="space-y-3">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">
              分类（留空代表「月度总预算」）
            </label>
            <input
              type="text"
              className="input w-full"
              placeholder="如：餐饮 / 购物 / 交通"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            />
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">预算金额 (¥)</label>
            <input
              type="number"
              step="0.01"
              required
              className="input w-full tabular-nums"
              value={form.amount}
              onChange={(e) => setForm({ ...form, amount: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn" onClick={() => setModalOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              保存预算
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
