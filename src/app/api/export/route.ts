import { NextResponse } from "next/server";
import { query } from "@/lib/db";

export async function GET() {
  const [accounts, categories, rules, transactions, wealthSnapshots, budgets] = await Promise.all([
    query(`SELECT * FROM accounts ORDER BY id`),
    query(`SELECT * FROM categories ORDER BY id`),
    query(`SELECT * FROM category_rules ORDER BY id`),
    query(`SELECT * FROM transactions ORDER BY id`),
    query(`SELECT * FROM wealth_snapshots ORDER BY id`),
    query(`SELECT * FROM budgets ORDER BY id`),
  ]);

  const payload = JSON.stringify(
    {
      exportedAt: new Date().toISOString(),
      version: "2.0.0",
      accounts,
      categories,
      rules,
      transactions,
      wealthSnapshots,
      budgets,
    },
    null,
    2
  );

  return new NextResponse(payload, {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="ledger-backup-${new Date().toISOString().slice(0, 10)}.json"`,
    },
  });
}
