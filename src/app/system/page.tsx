"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Download, Plus, Trash2, Bot } from "lucide-react";

interface Rule {
  id: number;
  match_field: string;
  match_type: string;
  keyword: string;
  target_type: string;
  category: string;
  priority: number;
  enabled: boolean;
  hit_count: number;
}

export default function SystemPage() {
  const [rules, setRules] = useState<Rule[]>([]);
  const [form, setForm] = useState({
    keyword: "",
    target_type: "expense",
    category: "餐饮",
    match_field: "note",
    match_type: "contains",
  });

  const loadRules = useCallback(() => {
    fetch("/api/rules")
      .then((r) => r.json())
      .then((d) => setRules(d.items || []));
  }, []);

  useEffect(() => {
    loadRules();
  }, [loadRules]);

  const addRule = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.keyword.trim()) return;
    await fetch("/api/rules", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    setForm({ ...form, keyword: "" });
    loadRules();
  };

  const delRule = async (id: number) => {
    await fetch(`/api/rules?id=${id}`, { method: "DELETE" });
    loadRules();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">系统设置 · 规则 · 备份</h1>
        <p className="text-sm text-[var(--text-muted)] mt-0.5">
          管理自动分类规则（Firefly III 风格）、全量数据备份以及 Hermes Agent / Telegram 接入说明
        </p>
      </div>

      {/* Backup Card */}
      <div className="card p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold">全量数据导出（JSON）</h2>
          <p className="text-xs text-[var(--text-muted)] mt-0.5">
            包含账户、分类、规则、全部流水、理财快照与预算
          </p>
        </div>
        <a href="/api/export" className="btn btn-primary">
          <Download className="h-4 w-4" />
          导出备份 JSON
        </a>
      </div>

      {/* Rules Engine */}
      <div className="card p-5 space-y-4">
        <div>
          <h2 className="text-sm font-semibold">自动分类规则引擎</h2>
          <p className="text-xs text-[var(--text-muted)]">
            通过 API 新增流水未指定分类或为「其他支出」时，自动按优先级匹配规则
          </p>
        </div>

        <form onSubmit={addRule} className="flex flex-wrap gap-2 items-end">
          <input
            type="text"
            className="input flex-1 min-w-[160px]"
            placeholder="关键词，如：星巴克 / 滴滴 / 话费"
            value={form.keyword}
            onChange={(e) => setForm({ ...form, keyword: e.target.value })}
          />
          <select
            className="select"
            value={form.target_type}
            onChange={(e) => setForm({ ...form, target_type: e.target.value })}
          >
            <option value="expense">支出</option>
            <option value="income">收入</option>
          </select>
          <input
            type="text"
            className="input w-32"
            placeholder="目标分类"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          />
          <button type="submit" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            添加规则
          </button>
        </form>

        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[var(--border)] text-left text-xs text-[var(--text-muted)]">
                <th className="py-2 pr-3 font-medium">关键词</th>
                <th className="py-2 pr-3 font-medium">匹配字段</th>
                <th className="py-2 pr-3 font-medium">目标类型</th>
                <th className="py-2 pr-3 font-medium">目标分类</th>
                <th className="py-2 pr-3 text-right font-medium">命中次数</th>
                <th className="py-2 text-right font-medium">操作</th>
              </tr>
            </thead>
            <tbody>
              {rules.map((r) => (
                <tr key={r.id} className="border-b border-[var(--border)] last:border-0">
                  <td className="py-2.5 pr-3 font-medium">{r.keyword}</td>
                  <td className="py-2.5 pr-3 text-xs text-[var(--text-muted)]">{r.match_field}</td>
                  <td className="py-2.5 pr-3 text-xs">{r.target_type}</td>
                  <td className="py-2.5 pr-3 text-xs font-medium">{r.category}</td>
                  <td className="py-2.5 pr-3 text-right tabular-nums text-xs">{r.hit_count}</td>
                  <td className="py-2.5 text-right">
                    <button
                      className="p-1.5 rounded-lg hover:bg-[var(--expense-soft)] text-[var(--expense)]"
                      onClick={() => delRule(r.id)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Hermes Integration Docs */}
      <div className="card p-5 space-y-3">
        <div className="flex items-center gap-2">
          <Bot className="h-5 w-5 text-[var(--accent)]" />
          <h2 className="text-sm font-semibold">Telegram → Hermes Agent 集成接口</h2>
        </div>
        <div className="text-xs text-[var(--text-secondary)] space-y-1.5">
          <p>
            <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">POST /api/transactions</code>{" "}
            — 日常清晰小额流水直接入账（自动匹配分类规则）
          </p>
          <p>
            <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">POST /api/drafts</code>{" "}
            — 大额、截图对账、未知去向转账、低置信度条目进入待确认草稿箱
          </p>
          <p>
            <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">POST /api/transfers</code>{" "}
            — 成对记录内部转账 / 信用卡还款
          </p>
          <p>
            <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">POST /api/wealth/snapshots</code>{" "}
            — 记录理财账户市值快照，不污染日常现金流
          </p>
          <p>
            <code className="bg-[var(--surface-muted)] px-1.5 py-0.5 rounded">GET /api/reports/monthly?month=YYYY-MM</code>{" "}
            — 结构化月报（已严格分离日常收支与转账/市值调整）
          </p>
        </div>
      </div>
    </div>
  );
}
