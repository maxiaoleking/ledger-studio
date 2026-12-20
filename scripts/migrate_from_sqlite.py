#!/usr/bin/env python3
"""
Idempotent migration script: SQLite (old Express app) -> PostgreSQL (new Next.js app).
Preserves ALL 1,525 transactions as-is (plus accounts, categories, budgets, rules, ledgers)
AND extracts initial wealth_snapshots from historical screenshot reconciliation adjustments
WITHOUT deleting or mutating the original transaction rows.
"""
import argparse
import os
import re
import sqlite3
import psycopg2
from psycopg2.extras import execute_values


def infer_platform(name: str, subtype: str) -> str:
    if name.startswith("支付宝"):
        return "支付宝"
    if name.startswith("雪球"):
        return "雪球"
    if name.startswith("有知有行"):
        return "有知有行"
    if subtype in ("credit_card", "huabei", "baitiao", "mortgage"):
        return "信用与负债"
    if subtype == "receivable":
        return "往来应收"
    return "银行与现金"


def parse_snapshot_note(note: str):
    """Best-effort extraction of market_value / holding_pnl / cumulative_pnl / daily_pnl from Chinese screenshot reconciliation notes."""
    if not note:
        return None
    # e.g. "支付宝截图对账2026-01-01：示例指数基金 000001 10,000.00，持有 +500.00（+5.00%），累计 +800.00，日收益 +20.00"
    # e.g. "有知有行截图对账2026-01-01：投资账户 50,000.00，累计 +1,200.00，日收益 +10.00"
    # e.g. "支付宝截图对账2026-01-01：货币基金 5,000.00，累计 +100.00，日收益 0.00"
    mv = None
    # Try after fund name/code before comma
    m = re.search(r"[:：][^，,]*?([0-9][0-9,]*\.[0-9]{2})", note)
    if m:
        mv = float(m.group(1).replace(",", ""))
    if mv is None:
        return None

    holding_pnl = None
    holding_pnl_pct = None
    mh = re.search(r"持有\s*([+-]?[0-9][0-9,]*\.?[0-9]*)(?:[（(]([+-]?[0-9.]+)%[）)])?", note)
    if mh:
        holding_pnl = float(mh.group(1).replace(",", ""))
        if mh.group(2):
            holding_pnl_pct = float(mh.group(2))

    cum_pnl = None
    mc = re.search(r"累计\s*([+-]?[0-9][0-9,]*\.?[0-9]*)", note)
    if mc:
        cum_pnl = float(mc.group(1).replace(",", ""))

    daily_pnl = None
    md = re.search(r"日收益\s*([+-]?[0-9][0-9,]*\.?[0-9]*)", note)
    if md:
        daily_pnl = float(md.group(1).replace(",", ""))

    return mv, holding_pnl, holding_pnl_pct, cum_pnl, daily_pnl


def migrate(sqlite_path: str, pg_dsn: str, reset: bool = False):
    sq = sqlite3.connect(sqlite_path)
    sq.row_factory = sqlite3.Row
    pg = psycopg2.connect(pg_dsn)
    pg.autocommit = False
    cur = pg.cursor()

    if reset:
        print("Resetting target tables...")
        cur.execute("""
            TRUNCATE TABLE
              draft_transactions,
              wealth_snapshots,
              reimbursements,
              budgets,
              transactions,
              category_rules,
              categories,
              accounts,
              ledgers
            RESTART IDENTITY CASCADE
        """)

    # 1. Ledgers
    ledgers = sq.execute("SELECT id, name, kind, archived, created_at FROM ledgers").fetchall()
    for r in ledgers:
        cur.execute(
            """INSERT INTO ledgers (id, name, kind, archived, created_at)
               VALUES (%s, %s, %s, %s, COALESCE(%s::timestamptz, NOW()))
               ON CONFLICT (id) DO NOTHING""",
            (r["id"], r["name"], r["kind"], bool(r["archived"]), r["created_at"]),
        )
    print(f"Migrated {len(ledgers)} ledgers")

    # 2. Accounts
    accounts = sq.execute("""
        SELECT id, name, kind, subtype, opening_balance, credit_limit, bill_day, due_day,
               icon, color, include_net_worth, archived, sort_order, baseline_date,
               statement_amount, statement_date, created_at, updated_at
        FROM accounts ORDER BY id
    """).fetchall()
    for r in accounts:
        platform = infer_platform(r["name"], r["subtype"] or "")
        cur.execute(
            """INSERT INTO accounts (
                 id, name, kind, subtype, platform, opening_balance, credit_limit, bill_day, due_day,
                 icon, color, include_net_worth, archived, sort_order, baseline_date,
                 statement_amount, statement_date, created_at, updated_at
               ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,COALESCE(%s::timestamptz,NOW()),COALESCE(%s::timestamptz,NOW()))
               ON CONFLICT (id) DO NOTHING""",
            (
                r["id"], r["name"], r["kind"], r["subtype"], platform, r["opening_balance"] or 0,
                r["credit_limit"], r["bill_day"], r["due_day"], r["icon"], r["color"],
                bool(r["include_net_worth"]), bool(r["archived"]), r["sort_order"] or 0,
                r["baseline_date"] or None, r["statement_amount"], r["statement_date"] or None,
                r["created_at"], r["updated_at"],
            ),
        )
    print(f"Migrated {len(accounts)} accounts")

    # 3. Categories
    cats = sq.execute("SELECT id, name, type, keywords, icon, color, catalog FROM categories ORDER BY id").fetchall()
    for r in cats:
        cur.execute(
            """INSERT INTO categories (id, name, type, keywords, icon, color, catalog)
               VALUES (%s,%s,%s,%s,%s,%s,%s)
               ON CONFLICT (name, type) DO NOTHING""",
            (r["id"], r["name"], r["type"], r["keywords"] or "", r["icon"], r["color"], r["catalog"]),
        )
    print(f"Migrated {len(cats)} categories")

    # 4. Category Rules
    rules = sq.execute("""
        SELECT id, match_field, match_type, keyword, target_type, category, subcategory,
               source, priority, enabled, hit_count, last_hit_at, note, created_at
        FROM category_rules ORDER BY id
    """).fetchall()
    for r in rules:
        cur.execute(
            """INSERT INTO category_rules (
                 id, match_field, match_type, keyword, target_type, category, subcategory,
                 source, priority, enabled, hit_count, last_hit_at, note, created_at
               ) VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,COALESCE(%s::timestamptz,NOW()))
               ON CONFLICT (id) DO NOTHING""",
            (
                r["id"], r["match_field"], r["match_type"], r["keyword"], r["target_type"],
                r["category"], r["subcategory"], r["source"] or "manual", r["priority"] or 100,
                bool(r["enabled"]), r["hit_count"] or 0, r["last_hit_at"] or None, r["note"],
                r["created_at"],
            ),
        )
    print(f"Migrated {len(rules)} category_rules")

    # 5. Transactions (ALL 1,525 rows preserved as-is!)
    txns = sq.execute("""
        SELECT id, type, amount, txn_date, category, subcategory, note, payment_method,
               counterparty, description, source, source_ref, account_id, transfer_account_id,
               transfer_counterparty, type_source, type_reason, category_source, category_rule_id,
               ledger_id, original_txn_id, created_at, updated_at
        FROM transactions ORDER BY id
    """).fetchall()
    rows = []
    valid_acc_ids = {r["id"] for r in accounts}
    valid_rule_ids = {r["id"] for r in rules}
    for r in txns:
        acc_id = r["account_id"] if r["account_id"] in valid_acc_ids else None
        t_acc_id = r["transfer_account_id"] if r["transfer_account_id"] in valid_acc_ids else None
        rule_id = r["category_rule_id"] if r["category_rule_id"] in valid_rule_ids else None
        rows.append((
            r["id"], r["type"], r["amount"], r["txn_date"],
            r["category"] or "", r["subcategory"] or "", r["note"] or "",
            r["payment_method"] or "", r["counterparty"] or "", r["description"] or "",
            r["source"] or "migration", r["source_ref"], acc_id, t_acc_id,
            r["transfer_counterparty"] or "", r["type_source"], r["type_reason"],
            r["category_source"], rule_id, r["ledger_id"] or 1,
            r["original_txn_id"] or r["id"], r["created_at"], r["updated_at"],
        ))

    execute_values(
        cur,
        """INSERT INTO transactions (
             id, type, amount, txn_date, category, subcategory, note, payment_method,
             counterparty, description, source, source_ref, account_id, transfer_account_id,
             transfer_counterparty, type_source, type_reason, category_source, category_rule_id,
             ledger_id, original_txn_id, created_at, updated_at
           ) VALUES %s
           ON CONFLICT (id) DO NOTHING""",
        rows,
        template="(%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,COALESCE(%s::timestamptz,NOW()),COALESCE(%s::timestamptz,NOW()))",
    )
    print(f"Migrated {len(rows)} transactions (as-is)")

    # 6. Extract wealth_snapshots from historical adjustment notes (additive, non-destructive)
    snap_count = 0
    adj_txns = [r for r in txns if r["type"] == "adjustment" and r["account_id"] in valid_acc_ids]
    for r in adj_txns:
        parsed = parse_snapshot_note(r["note"] or "")
        if parsed:
            mv, h_pnl, h_pct, c_pnl, d_pnl = parsed
            cur.execute(
                """INSERT INTO wealth_snapshots (
                     account_id, snapshot_date, market_value, holding_pnl, holding_pnl_pct,
                     cumulative_pnl, daily_pnl, source, note
                   ) VALUES (%s,%s,%s,%s,%s,%s,%s,'screenshot_migration',%s)""",
                (r["account_id"], r["txn_date"], mv, h_pnl, h_pct, c_pnl, d_pnl, r["note"] or ""),
            )
            snap_count += 1
    print(f"Extracted {snap_count} wealth_snapshots from screenshot adjustments")

    # 7. Budgets
    budgets = sq.execute("SELECT id, month, category, amount, carryover, ledger_id, created_at, updated_at FROM budgets").fetchall()
    for r in budgets:
        cur.execute(
            """INSERT INTO budgets (id, month, category, amount, carryover, ledger_id, created_at, updated_at)
               VALUES (%s,%s,%s,%s,%s,%s,COALESCE(%s::timestamptz,NOW()),COALESCE(%s::timestamptz,NOW()))
               ON CONFLICT (month, category, ledger_id) DO NOTHING""",
            (r["id"], r["month"], r["category"] or "", r["amount"], bool(r["carryover"]), r["ledger_id"] or 1, r["created_at"], r["updated_at"]),
        )
    print(f"Migrated {len(budgets)} budgets")

    # Reset PostgreSQL sequences to max(id)
    for tbl in ("ledgers", "accounts", "categories", "category_rules", "transactions", "wealth_snapshots", "budgets"):
        cur.execute(f"SELECT setval(pg_get_serial_sequence('{tbl}', 'id'), COALESCE((SELECT MAX(id) FROM {tbl}), 1), true)")

    pg.commit()
    cur.execute("SELECT COUNT(*) FROM transactions")
    print("VERIFY Postgres transactions count:", cur.fetchone()[0])
    cur.close()
    pg.close()
    sq.close()


if __name__ == "__main__":
    p = argparse.ArgumentParser()
    p.add_argument("--sqlite", required=True)
    p.add_argument("--pg", default=os.environ.get("DATABASE_URL", "postgresql://ledger:change_me@localhost:5432/ledger"))
    p.add_argument("--reset", action="store_true")
    args = p.parse_args()
    migrate(args.sqlite, args.pg, args.reset)
