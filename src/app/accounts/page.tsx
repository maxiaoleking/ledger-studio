"use client";

import React, { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { fmtMoney, SUBTYPE_LABELS, todayISO } from "@/lib/format";
import { ArrowRightLeft, Plus } from "lucide-react";

interface Account {
  id: number;
  name: string;
  kind: "asset" | "liability";
  subtype: string;
  platform: string;
  opening_balance: number;
  credit_limit: number | null;
  bill_day: number | null;
  due_day: number | null;
  txn_count: number;
  latest_market_value: number | null;
  latest_snapshot_date: string | null;
}

export default function AccountsPage() {
  const [items, setItems] = useState<Account[]>([]);
  const [transferOpen, setTransferOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [tForm, setTForm] = useState({
    from_account_id: "",
    to_account_id: "",
    amount: "",
    txn_date: todayISO(),
    note: "",
  });
  const [aForm, setAForm] = useState({
    name: "",
    kind: "asset",
    subtype: "bank",
    platform: "银行与现金",
    opening_balance: "0",
  });

  const load = useCallback(() => {
    fetch("/api/accounts")
      .then((r) => r.json())
      .then((d) => setItems(d.items || []));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const assets = items.filter((a) => a.kind === "asset");
  const liabilities = items.filter((a) => a.kind === "liability");
  const totalLiab = liabilities.reduce((s, a) => s + Number(a.opening_balance || 0), 0);

  const submitTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/transfers", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(tForm),
    });
    setTransferOpen(false);
    load();
  };

  const submitAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    await fetch("/api/accounts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(aForm),
    });
    setAddOpen(false);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">账户与还款中心</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            资产账户 {assets.length} 个 · 负债账户 {liabilities.length} 个（期初负债合计{" "}
            {fmtMoney(totalLiab)}）
          </p>
        </div>
        <div className="flex gap-2">
          <button
            className="btn"
            onClick={() => {
              setTForm({
                from_account_id: assets[0]?.id ? String(assets[0].id) : "",
                to_account_id: liabilities[0]?.id ? String(liabilities[0].id) : "",
                amount: "",
                txn_date: todayISO(),
                note: "信用卡/账户还款",
              });
              setTransferOpen(true);
            }}
          >
            <ArrowRightLeft className="h-4 w-4" />
            转账 / 还款
          </button>
          <button className="btn btn-primary" onClick={() => setAddOpen(true)}>
            <Plus className="h-4 w-4" />
            新建账户
          </button>
        </div>
      </div>

      {/* Assets */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">资产账户</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {assets.map((a) => (
            <div key={a.id} className="card p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{a.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {a.platform || "—"} · {SUBTYPE_LABELS[a.subtype] || a.subtype}
                  </div>
                </div>
                <span className="rounded-full bg-[var(--income-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--income)]">
                  资产
                </span>
              </div>
              <div className="pt-1 flex items-end justify-between">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">
                    {a.latest_market_value !== null ? `快照市值 (${a.latest_snapshot_date})` : "期初余额"}
                  </div>
                  <div className="text-lg font-semibold tabular-nums">
                    {fmtMoney(a.latest_market_value ?? a.opening_balance)}
                  </div>
                </div>
                <div className="text-xs text-[var(--text-muted)]">{a.txn_count} 笔流水</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Liabilities */}
      <section className="space-y-3">
        <h2 className="text-sm font-semibold text-[var(--text-secondary)]">信用与负债账户</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {liabilities.map((a) => (
            <div key={a.id} className="card p-4 space-y-2">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-semibold">{a.name}</div>
                  <div className="text-xs text-[var(--text-muted)]">
                    {SUBTYPE_LABELS[a.subtype] || a.subtype}
                    {a.bill_day ? ` · 账单日 ${a.bill_day}号` : ""}
                    {a.due_day ? ` · 还款日 ${a.due_day}号` : ""}
                  </div>
                </div>
                <span className="rounded-full bg-[var(--expense-soft)] px-2 py-0.5 text-[10px] font-medium text-[var(--expense)]">
                  负债
                </span>
              </div>
              <div className="pt-1 flex items-end justify-between">
                <div>
                  <div className="text-[11px] text-[var(--text-muted)]">期初待还 / 本金</div>
                  <div className="text-lg font-semibold tabular-nums text-[var(--expense)]">
                    {fmtMoney(a.opening_balance)}
                  </div>
                </div>
                <div className="text-xs text-[var(--text-muted)]">{a.txn_count} 笔流水</div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Transfer Modal */}
      <Modal open={transferOpen} title="内部转账 / 信用卡还款（成对记录）" onClose={() => setTransferOpen(false)}>
        <form onSubmit={submitTransfer} className="space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">转出账户</label>
              <select
                className="select w-full"
                value={tForm.from_account_id}
                onChange={(e) => setTForm({ ...tForm, from_account_id: e.target.value })}
              >
                {items.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">转入账户</label>
              <select
                className="select w-full"
                value={tForm.to_account_id}
                onChange={(e) => setTForm({ ...tForm, to_account_id: e.target.value })}
              >
                {items.map((a) => (
                  <option key={`to-${a.id}`} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">金额 (¥)</label>
              <input
                type="number"
                step="0.01"
                required
                className="input w-full tabular-nums"
                value={tForm.amount}
                onChange={(e) => setTForm({ ...tForm, amount: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">日期</label>
              <input
                type="date"
                required
                className="input w-full"
                value={tForm.txn_date}
                onChange={(e) => setTForm({ ...tForm, txn_date: e.target.value })}
              />
            </div>
          </div>
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">备注</label>
            <input
              type="text"
              className="input w-full"
              value={tForm.note}
              onChange={(e) => setTForm({ ...tForm, note: e.target.value })}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn" onClick={() => setTransferOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              记录转账
            </button>
          </div>
        </form>
      </Modal>

      {/* Add Account Modal */}
      <Modal open={addOpen} title="新建账户" onClose={() => setAddOpen(false)}>
        <form onSubmit={submitAccount} className="space-y-3">
          <div>
            <label className="block text-xs text-[var(--text-muted)] mb-1">账户名称</label>
            <input
              type="text"
              required
              className="input w-full"
              placeholder="如：XX银行储蓄卡"
              value={aForm.name}
              onChange={(e) => setAForm({ ...aForm, name: e.target.value })}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">大类</label>
              <select
                className="select w-full"
                value={aForm.kind}
                onChange={(e) => setAForm({ ...aForm, kind: e.target.value })}
              >
                <option value="asset">资产</option>
                <option value="liability">负债</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">子类型</label>
              <select
                className="select w-full"
                value={aForm.subtype}
                onChange={(e) => setAForm({ ...aForm, subtype: e.target.value })}
              >
                <option value="bank">银行储蓄</option>
                <option value="investment">理财投资</option>
                <option value="receivable">往来应收</option>
                <option value="credit_card">信用卡</option>
                <option value="huabei">花呗</option>
                <option value="baitiao">京东白条</option>
                <option value="mortgage">房贷</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">所属平台</label>
              <input
                type="text"
                className="input w-full"
                value={aForm.platform}
                onChange={(e) => setAForm({ ...aForm, platform: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">期初余额 (¥)</label>
              <input
                type="number"
                step="0.01"
                className="input w-full tabular-nums"
                value={aForm.opening_balance}
                onChange={(e) => setAForm({ ...aForm, opening_balance: e.target.value })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button type="button" className="btn" onClick={() => setAddOpen(false)}>
              取消
            </button>
            <button type="submit" className="btn btn-primary">
              创建账户
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
