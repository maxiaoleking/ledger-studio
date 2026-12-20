export function fmtMoney(val: number | string | null | undefined, showSign = false): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return "¥0.00";
  const abs = Math.abs(n).toLocaleString("zh-CN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  if (n < 0) return `-¥${abs}`;
  if (showSign && n > 0) return `+¥${abs}`;
  return `¥${abs}`;
}

export function fmtCompact(val: number | string | null | undefined): string {
  const n = Number(val ?? 0);
  if (Math.abs(n) >= 10000) {
    return `¥${(n / 10000).toFixed(2)}万`;
  }
  return fmtMoney(n);
}

export function fmtPct(val: number | string | null | undefined, showSign = true): string {
  const n = Number(val ?? 0);
  if (!Number.isFinite(n)) return "0.00%";
  const s = n.toFixed(2);
  if (showSign && n > 0) return `+${s}%`;
  return `${s}%`;
}

export function todayISO(): string {
  const d = new Date();
  const tzOffset = 8 * 60; // Asia/Shanghai
  const local = new Date(d.getTime() + (tzOffset + d.getTimezoneOffset()) * 60000);
  return local.toISOString().slice(0, 10);
}

export function currentMonth(): string {
  return todayISO().slice(0, 7);
}

export function monthBounds(month: string): { from: string; to: string } {
  const [y, m] = month.split("-").map(Number);
  const lastDay = new Date(y, m, 0).getDate();
  const mm = String(m).padStart(2, "0");
  return {
    from: `${y}-${mm}-01`,
    to: `${y}-${mm}-${String(lastDay).padStart(2, "0")}`,
  };
}

export const TYPE_LABELS: Record<string, string> = {
  expense: "支出",
  income: "收入",
  transfer: "转账",
  adjustment: "市值/调整",
};

export const SUBTYPE_LABELS: Record<string, string> = {
  bank: "银行储蓄",
  cash: "现金",
  investment: "理财投资",
  receivable: "往来应收",
  credit_card: "信用卡",
  huabei: "花呗",
  baitiao: "京东白条",
  mortgage: "房贷",
};
