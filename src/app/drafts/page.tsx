"use client";

import React, { useCallback, useEffect, useState } from "react";
import { fmtMoney } from "@/lib/format";
import { Check, X, Inbox } from "lucide-react";

interface Draft {
  id: number;
  status: string;
  kind: string;
  payload: Record<string, unknown>;
  confidence: number;
  reason: string;
  raw_message: string;
  created_at: string;
}

const REASON_LABELS: Record<string, string> = {
  large_amount: "大额支出待核",
  screenshot_recon: "截图对账快照",
  unknown_transfer: "转账去向待确认",
  low_confidence: "分类置信度较低",
  needs_review: "需要人工复核",
};

export default function DraftsPage() {
  const [items, setItems] = useState<Draft[]>([]);
  const [status, setStatus] = useState("pending");
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    fetch(`/api/drafts?status=${status}`)
      .then((r) => r.json())
      .then((d) => setItems(d.items || []))
      .finally(() => setLoading(false));
  }, [status]);

  useEffect(() => {
    load();
  }, [load]);

  const act = async (id: number, action: "approve" | "reject") => {
    await fetch(`/api/drafts/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action }),
    });
    load();
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">待确认草稿箱</h1>
          <p className="text-sm text-[var(--text-muted)] mt-0.5">
            Telegram → Hermes Agent 解析出的大额、截图对账或低置信度条目将在此等待确认
          </p>
        </div>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="pending">待确认</option>
          <option value="approved">已入账</option>
          <option value="rejected">已忽略</option>
          <option value="all">全部</option>
        </select>
      </div>

      {loading ? (
        <div className="card p-10 text-center text-[var(--text-muted)]">加载中...</div>
      ) : items.length === 0 ? (
        <div className="card p-12 text-center space-y-2">
          <Inbox className="h-8 w-8 mx-auto text-[var(--text-muted)]" />
          <div className="text-sm font-medium">当前没有{status === "pending" ? "待确认" : ""}草稿</div>
          <div className="text-xs text-[var(--text-muted)]">
            日常清晰的 Telegram 记账会自动入账；异常条目会自动出现在这里
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((d) => {
            const p = d.payload || {};
            const amount = Number(p.amount ?? p.market_value ?? 0);
            return (
              <div key={d.id} className="card p-5 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1.5 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[var(--adjust-soft)] px-2.5 py-0.5 text-[11px] font-medium text-[var(--adjust)]">
                      {REASON_LABELS[d.reason] || d.reason}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      置信度 {(d.confidence * 100).toFixed(0)}% · #{d.id}
                    </span>
                    <span className="text-xs text-[var(--text-muted)]">
                      {String(p.txn_date || p.snapshot_date || "")}
                    </span>
                  </div>
                  <div className="text-sm font-medium">
                    {String(p.note || d.raw_message || "（无说明）")}
                  </div>
                  <div className="text-xs text-[var(--text-muted)]">
                    类型：{String(p.type || d.kind)} · 分类：{String(p.category || "—")}
                    {d.raw_message ? ` · 原文：「${d.raw_message}」` : ""}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <div className="text-lg font-semibold tabular-nums">{fmtMoney(amount)}</div>
                  {d.status === "pending" && (
                    <div className="flex gap-2">
                      <button className="btn btn-income py-1.5 px-3" onClick={() => act(d.id, "approve")}>
                        <Check className="h-4 w-4" />
                        入账
                      </button>
                      <button className="btn btn-danger py-1.5 px-3" onClick={() => act(d.id, "reject")}>
                        <X className="h-4 w-4" />
                        忽略
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
