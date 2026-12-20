import type { Metadata } from "next";
import "./globals.css";
import { ThemeProvider } from "@/components/ThemeProvider";
import SidebarLayout from "@/components/SidebarLayout";

export const metadata: Metadata = {
  title: "Ledger Studio · 个人财务与理财系统",
  description: "双视角个人记账、理财净值追踪与 Hermes Telegram 自动化工作流",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <body>
        <ThemeProvider>
          <SidebarLayout>{children}</SidebarLayout>
        </ThemeProvider>
      </body>
    </html>
  );
}
