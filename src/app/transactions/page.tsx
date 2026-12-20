"use client";

import React, { useCallback, useEffect, useState } from "react";
import Modal from "@/components/Modal";
import { fmtMoney, todayISO, TYPE_LABELS } from "@/lib/format";
import { Plus, Search, Trash2, Edit3, CheckSquare } from "lucide-react";

interface Txn {
  id: number;
  type: "expense" | "income" | "transfer" | "adjustment";
  amount: number;
  txn_date: string;
  category: string;
  note: string;
  counterparty: string;
  source: string;
  account_id: number | null;
  account_name: string | null;
  transfer_account_id: number | null;
  transfer_account_name: string | null;
}

interface Account {
  id: number;
  name: string;
  kind: string;
}

interface Category {
  id: number;
  name: string;
  type: string;
}

export default function TransactionsPage() {
  const [items, setItems] = useState<Txn[]>([]);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ income: 0, expense: 0 });
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  const [type, setType] = useState("cashflow");
  const [category, setCategory] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [q, setQ] = useState("");

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkCat, setBulkCat] = useState("");
  const [bulkType, setBulkType] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Partial<Txn> | null>(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    if (sp.get("type")) setType(sp.get("type")!);
    if (sp.get("category")) setCategory(sp.get("category")!);
    if (sp.get("from")) setFrom(sp.get("from")!);
    if (sp.get("to")) setTo(sp.get("to")!);
    if (sp.get("new") === "1") {
      setEditing({ type: "expense", txn_date: todayISO(), amount: 0, category: "餐饮", note: "" });
      setModalOpen(true);
    }
    fetch("/api/accounts").then((r) => r.json()).then((d) => setAccounts(d.items || []));
    fetch("/api/categories").then((r) => r.json()).then((d) => setCategories(d.items || []));
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const sp = new URLSearchParams({
      page: String(page),
      pageSize: "50",
    });
    if (type) sp.set("type", type);
    if (category) sp.set("category", category);
    if (from) sp.set("from", from);
    if (to) sp.set("to", to);
    if (q) sp.set("q", q);

    fetch(`/api/transactions?${sp.toString()}`)
      .then((r) => r.json())
      .then((d) => {
        setItems(d.items || []);
        setTotal(d.total || 0);
        setSummary(d.summary || { income: 0, expense: 0 });
        setSelected([]);
      })
      .finally(() => setLoading(false));
  }, [page, type, category, from, to, q]);

  useEffect(() => {
    load();
  }, [load]);

  const toggleAll = () => {
    if (selected.length === items.length) setSelected([]);
    else setSelected(items.map((i) => i.id));
  };

  const toggleOne = (id: number) => {
    setSelected((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const applyBulk = async () => {
    if (selected.length === 0 || (!bulkCat && !bulkType)) return;
    await fetch("/api/transactions/bulk", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ids: selected,
        ...(bulkCat ? { category: bulkCat } : {}),
        ...(bulkType ? { type: bulkType } : {}),
      }),
    });
    setBulkCat("");
    setBulkType("");
    load();
  };

  const saveTxn = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const isEdit = Boolean(editing.id);
    const url = isEdit ? `/api/transactions/${editing.id}` : "/api/transactions";
    await fetch(url, {
      method: isEdit ? "PUT" : "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(editing),
    });
    setModalOpen(false);
    setEditing(null);
    load();
  };

  const deleteTxn = async (id: number) => {
    if (!confirm(`确定删除流水 #${id}？`)) return;
    await fetch(`/api/transactions/${id}`, { method: "DELETE" });
    load();
  };

  const badgeStyle = (t: string) => {
    if (t === "income") return { background: "var(--income-soft)", color: "var(--income)" };
    if (t === "expense") return { background: "var(--expense-soft)", color: "var(--expense)" };
    if (t === "transfer") return { background: "var(--transfer-soft)", color: "var(--transfer)" };
    return { background: "var(--adjust-soft)", color: "var(--adjust)" };
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">日常流水</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            共 {total} 笔 · 筛选按 <code className="text-xs">txn_date</code> 精确过滤
          </p>
        </div>
        <button
          className="btn btn-primary"
          onClick={() => {
            setEditing({ type: "expense", txn_date: todayISO(), amount: 0, category: "餐饮", note: "" });
            setModalOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          记一笔
        </button>
      </div>

      {/* Filters */}
      <div className="card p-4 flex flex-wrap items-end gap-3">
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">类型视角</label>
          <select
            className="select"
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
          >
            <option value="cashflow">日常收支 (推荐)</option>
            <option value="">全部类型</option>
            <option value="expense">仅支出</option>
            <option value="income">仅收入</option>
            <option value="transfer">仅转账/还款</option>
            <option value="adjustment">仅市值/余额调整</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">分类</label>
          <select
            className="select"
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
          >
            <option value="">全部分类</option>
            {categories.map((c) => (
              <option key={`${c.type}-${c.name}`} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">开始日期</label>
          <input
            type="date"
            className="input tabular-nums"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div>
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">结束日期</label>
          <input
            type="date"
            className="input tabular-nums"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className="flex-1 min-w-[180px]">
          <label className="block text-[11px] text-[var(--text-muted)] mb-1">关键词搜索</label>
          <div className="relative">
            <Search className="h-4 w-4 absolute left-2.5 top-2.5 text-[var(--text-muted)]" />
            <input
              type="text"
              className="input w-full pl-8"
              placeholder="备注 / 对方 / 分类..."
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
            />
          </div>
        </div>
      </div>

      {/* Bulk action bar */}
      {selected.length > 0 && (
        <div className="card p-3 flex flex-wrap items-center gap-3 border-[var(--accent)]">
          <span className="inline-flex items-center gap-1.5 text-sm font-medium">
            <CheckSquare className="h-4 w-4 text-[var(--accent)]" />
            已选 {selected.length} 笔
          </span>
          <select className="select" value={bulkType} onChange={(e) => setBulkType(e.target.value)}>
            <option value="">改为类型...</option>
            <option value="expense">支出</option>
            <option value="income">收入</option>
            <option value="transfer">转账/还款</option>
            <option value="adjustment">余额调整</option>
          </select>
          <select className="select" value={bulkCat} onChange={(e) => setBulkCat(e.target.value)}>
            <option value="">改为分类...</option>
            {categories.map((c) => (
              <option key={`b-${c.type}-${c.name}`} value={c.name}>
                {c.name}
              </option>
            ))}
          </select>
          <button className="btn btn-primary" onClick={applyBulk}>
            应用批量修改
          </button>
        </div>
      )}

      {/* Summary bar */}
      <div className="flex flex-wrap gap-4 text-sm">
        <span className="tabular-nums text-[var(--income)] font-medium">
          筛选收入：{fmtMoney(summary.income)}
        </span>
        <span className="tabular-nums text-[var(--expense)] font-medium">
          筛选支出：{fmtMoney(summary.expense)}
        </span>
        <span className="tabular-nums text-[var(--text-secondary)]">
          净额：{fmtMoney(summary.income - summary.expense, true)}
        </span>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--surface-muted)]/60 text-left text-xs text-[var(--text-muted)]">
                <th className="p-3 w-10">
                  <input
                    type="checkbox"
                    checked={items.length > 0 && selected.length === items.length}
                    onChange={toggleAll}
                  />
                </th>
                <th className="p-3 font-medium">日期</th>
                <th className="p-3 font-medium">类型</th>
                <th className="p-3 font-medium">分类</th>
                <th className="p-3 font-medium">说明</th>
                <th className="p-3 font-medium">账户</th>
                <th className="p-3 text-right font-medium">金额</th>
                <th className="p-3 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[var(--text-muted)]">
                    加载中...
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-[var(--text-muted)]">
                    没有匹配的流水记录
                  </td>
                </tr>
              ) : (
                items.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-[var(--border)] last:border-0 hover:bg-[var(--surface-muted)]/50"
                  >
                    <td className="p-3">
                      <input
                        type="checkbox"
                        checked={selected.includes(t.id)}
                        onChange={() => toggleOne(t.id)}
                      />
                    </td>
                    <td className="p-3 text-xs tabular-nums whitespace-nowrap">{t.txn_date}</td>
                    <td className="p-3 whitespace-nowrap">
                      <span
                        className="rounded-full px-2 py-0.5 text-[11px] font-medium"
                        style={badgeStyle(t.type)}
                      >
                        {TYPE_LABELS[t.type] || t.type}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap text-xs font-medium">{t.category || "—"}</td>
                    <td className="p-3 max-w-[340px] truncate" title={t.note}>
                      {t.note || "—"}
                    </td>
                    <td className="p-3 text-xs text-[var(--text-muted)] whitespace-nowrap">
                      {t.account_name || "—"}
                      {t.transfer_account_name ? ` → ${t.transfer_account_name}` : ""}
                    </td>
                    <td
                      className="p-3 text-right font-medium tabular-nums whitespace-nowrap"
                      style={{
                        color:
                          t.type === "income"
                            ? "var(--income)"
                            : t.type === "expense"
                            ? "var(--expense)"
                            : "var(--text)",
                      }}
                    >
                      {t.type === "income" ? "+" : t.type === "expense" ? "-" : ""}
                      {fmtMoney(t.amount)}
                    </td>
                    <td className="p-3 text-right whitespace-nowrap">
                      <button
                        className="p-1.5 rounded-lg hover:bg-[var(--surface-muted)] text-[var(--text-secondary)]"
                        onClick={() => {
                          setEditing({ ...t });
                          setModalOpen(true);
                        }}
                        title="编辑"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        className="p-1.5 rounded-lg hover:bg-[var(--expense-soft)] text-[var(--expense)]"
                        onClick={() => deleteTxn(t.id)}
                        title="删除"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="flex items-center justify-between border-t border-[var(--border)] px-4 py-3 text-xs text-[var(--text-muted)]">
          <span>
            第 {page} 页 · 共 {Math.max(1, Math.ceil(total / 50))} 页
          </span>
          <div className="flex gap-2">
            <button
              className="btn py-1 px-2.5 text-xs"
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
            >
              上一页
            </button>
            <button
              className="btn py-1 px-2.5 text-xs"
              disabled={page * 50 >= total}
              onClick={() => setPage((p) => p + 1)}
            >
              下一页
            </button>
          </div>
        </div>
      </div>

      {/* Add/Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing?.id ? `编辑流水 #${editing.id}` : "新增流水"}
        onClose={() => setModalOpen(false)}
      >
        {editing && (
          <form onSubmit={saveTxn} className="space-y-3">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">类型</label>
                <select
                  className="select w-full"
                  value={editing.type || "expense"}
                  onChange={(e) => setEditing({ ...editing, type: e.target.value as Txn["type"] })}
                >
                  <option value="expense">支出</option>
                  <option value="income">收入</option>
                  <option value="transfer">转账/还款</option>
                  <option value="adjustment">市值/余额调整</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">日期</label>
                <input
                  type="date"
                  required
                  className="input w-full"
                  value={editing.txn_date || todayISO()}
                  onChange={(e) => setEditing({ ...editing, txn_date: e.target.value })}
                />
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
                  value={editing.amount ?? ""}
                  onChange={(e) => setEditing({ ...editing, amount: Number(e.target.value) })}
                />
              </div>
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">分类</label>
                <input
                  list="cat-list"
                  className="input w-full"
                  value={editing.category || ""}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                />
                <datalist id="cat-list">
                  {categories.map((c) => (
                    <option key={`d-${c.type}-${c.name}`} value={c.name} />
                  ))}
                </datalist>
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[var(--text-muted)] mb-1">账户</label>
                <select
                  className="select w-full"
                  value={editing.account_id ?? ""}
                  onChange={(e) =>
                    setEditing({ ...editing, account_id: e.target.value ? Number(e.target.value) : null })
                  }
                >
                  <option value="">不指定</option>
                  {accounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>
              {editing.type === "transfer" && (
                <div>
                  <label className="block text-xs text-[var(--text-muted)] mb-1">转入账户</label>
                  <select
                    className="select w-full"
                    value={editing.transfer_account_id ?? ""}
                    onChange={(e) =>
                      setEditing({
                        ...editing,
                        transfer_account_id: e.target.value ? Number(e.target.value) : null,
                      })
                    }
                  >
                    <option value="">不指定</option>
                    {accounts.map((a) => (
                      <option key={`t-${a.id}`} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
            <div>
              <label className="block text-xs text-[var(--text-muted)] mb-1">备注说明</label>
              <input
                type="text"
                className="input w-full"
                value={editing.note || ""}
                onChange={(e) => setEditing({ ...editing, note: e.target.value })}
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" className="btn" onClick={() => setModalOpen(false)}>
                取消
              </button>
              <button type="submit" className="btn btn-primary">
                保存
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
}
