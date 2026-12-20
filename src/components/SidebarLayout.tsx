"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Inbox,
  PiggyBank,
  Wallet,
  TrendingUp,
  BarChart3,
  Settings,
  Sun,
  Moon,
  Menu,
  X,
} from "lucide-react";
import { useTheme } from "./ThemeProvider";

interface NavItem {
  label: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeKey?: "drafts";
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: "总览",
    items: [{ label: "仪表盘", href: "/", icon: LayoutDashboard }],
  },
  {
    title: "记账",
    items: [
      { label: "日常流水", href: "/transactions", icon: ArrowLeftRight },
      { label: "待确认草稿", href: "/drafts", icon: Inbox, badgeKey: "drafts" },
      { label: "月度预算", href: "/budgets", icon: PiggyBank },
    ],
  },
  {
    title: "资产",
    items: [
      { label: "账户与还款", href: "/accounts", icon: Wallet },
      { label: "理财与净值", href: "/wealth", icon: TrendingUp },
    ],
  },
  {
    title: "分析",
    items: [{ label: "收支与资产报表", href: "/analytics", icon: BarChart3 }],
  },
  {
    title: "系统",
    items: [{ label: "规则·导入·备份", href: "/system", icon: Settings }],
  },
];

export default function SidebarLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const { theme, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [draftCount, setDraftCount] = useState(0);

  useEffect(() => {
    fetch("/api/drafts?status=pending&limit=1")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d && typeof d.pendingCount === "number") setDraftCount(d.pendingCount);
      })
      .catch(() => {});
  }, [pathname]);

  const navContent = (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between px-4 py-5">
        <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--primary)] text-[var(--primary-fg)] font-bold text-sm">
            账
          </div>
          <div>
            <div className="text-sm font-semibold leading-tight">Ledger Studio</div>
            <div className="text-[11px] text-[var(--text-muted)]">双视角个人财务</div>
          </div>
        </Link>
        <button
          onClick={() => setMobileOpen(false)}
          className="rounded-lg p-1.5 text-[var(--text-muted)] lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-5 overflow-y-auto px-3 pb-4">
        {NAV_GROUPS.map((g) => (
          <div key={g.title}>
            <div className="mb-1.5 px-2.5 text-[11px] font-medium tracking-wide text-[var(--text-muted)]">
              {g.title}
            </div>
            <div className="space-y-0.5">
              {g.items.map((item) => {
                const active =
                  item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center justify-between rounded-lg px-2.5 py-2 text-[13.5px] font-medium transition-colors ${
                      active
                        ? "bg-[var(--surface-muted)] text-[var(--text)]"
                        : "text-[var(--text-secondary)] hover:bg-[var(--surface-muted)] hover:text-[var(--text)]"
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="h-4 w-4 shrink-0" />
                      {item.label}
                    </span>
                    {item.badgeKey === "drafts" && draftCount > 0 && (
                      <span className="rounded-full bg-[var(--adjust-soft)] px-2 py-0.5 text-[11px] font-semibold text-[var(--adjust)] tabular-nums">
                        {draftCount}
                      </span>
                    )}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="border-t border-[var(--border)] p-3">
        <button
          onClick={toggle}
          className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-[13px] text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
        >
          <span className="flex items-center gap-2">
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === "dark" ? "浅色主题" : "暗色主题"}
          </span>
          <span className="text-[11px] text-[var(--text-muted)]">
            {theme === "dark" ? "Dark" : "Light"}
          </span>
        </button>
        <div className="mt-2 px-2.5 text-[11px] text-[var(--text-muted)] flex items-center justify-between">
          <span>Telegram · Hermes</span>
          <span className="inline-flex items-center gap-1 text-[var(--income)]">
            <span className="h-1.5 w-1.5 rounded-full bg-[var(--income)]" />
            API 就绪
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[var(--bg)] text-[var(--text)]">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-[232px] lg:shrink-0 lg:flex-col lg:border-r lg:border-[var(--border)] lg:bg-[var(--surface)] lg:sticky lg:top-0 lg:h-screen">
        {navContent}
      </aside>

      {/* Mobile Header + Drawer */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-40 flex h-14 items-center justify-between border-b border-[var(--border)] bg-[var(--surface)] px-4 lg:hidden">
          <button
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="text-sm font-semibold">Ledger Studio</span>
          <button
            onClick={toggle}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--surface-muted)]"
          >
            {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        {mobileOpen && (
          <div
            className="fixed inset-0 z-50 flex lg:hidden bg-black/40"
            onClick={() => setMobileOpen(false)}
          >
            <div
              className="w-[248px] max-w-[82vw] bg-[var(--surface)] h-full shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              {navContent}
            </div>
          </div>
        )}

        <main className="flex-1 w-full max-w-[1320px] mx-auto px-4 py-6 sm:px-6 lg:px-8">
          {children}
        </main>
      </div>
    </div>
  );
}
