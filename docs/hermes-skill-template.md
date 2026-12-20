---
name: personal-finance-tracker
description: Record daily expenses/income, paired transfers, investment market-value snapshots, and confirmation drafts to Ledger Studio (Next.js + PostgreSQL) at http://localhost:3000.
trigger: Use when recording expenses/income, transfers/repayments, wealth screenshots, checking balance, approving drafts, or querying monthly reports.
---

# Personal Finance Tracker (Ledger Studio · PostgreSQL)

Local dual-perspective accounting system running at `http://localhost:3000`.
Cashflow (`income`/`expense`) is strictly separated from internal transfers (`transfer`) and wealth/investment market-value snapshots (`wealth_snapshots`).

## Quick Reference

| Action | Method | Endpoint |
|--------|--------|----------|
| Add clear daily cashflow | POST | `/api/transactions` |
| Query transactions (`from`/`to` strictly match `txn_date`) | GET | `/api/transactions?type=cashflow&from=YYYY-MM-DD&to=YYYY-MM-DD&page=1&pageSize=50` |
| Update / fix transaction | PUT | `/api/transactions/{id}` |
| Delete (Undo) transaction | DELETE | `/api/transactions/{id}` |
| Stage pending draft (high-value / screenshot / ambiguous) | POST | `/api/drafts` |
| List pending drafts | GET | `/api/drafts?status=pending` |
| Approve / reject draft | POST | `/api/drafts/{id}` (`{"action":"approve"}` or `{"action":"reject"}`) |
| Record internal transfer / repayment | POST | `/api/transfers` |
| Record wealth market-value snapshot | POST | `/api/wealth/snapshots` |
| Wealth portfolio summary | GET | `/api/wealth` |
| Structured monthly report | GET | `/api/reports/monthly?month=YYYY-MM` |
| List accounts | GET | `/api/accounts` |

## Routing Rules

1. **Clear daily small cashflow (< ¥500, clear category)** → `POST /api/transactions`
2. **High-value (>= ¥500), low confidence, unknown-destination transfer, or screenshot reconciliation** → `POST /api/drafts`
3. **Internal transfers & credit/loan repayments** → `POST /api/transfers` (NOT expense)
4. **Wealth / investment screenshots** → Stage as `kind: "snapshot"` in `/api/drafts` or post to `/api/wealth/snapshots`
