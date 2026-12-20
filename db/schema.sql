CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Multi-ledger support
CREATE TABLE IF NOT EXISTS ledgers (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  kind TEXT NOT NULL DEFAULT 'daily',
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Accounts: cash, bank, investment, receivable, credit_card, huabei, baitiao, mortgage
CREATE TABLE IF NOT EXISTS accounts (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  kind TEXT NOT NULL CHECK (kind IN ('asset', 'liability')),
  subtype TEXT NOT NULL,
  platform TEXT NOT NULL DEFAULT '',
  opening_balance NUMERIC(14,2) NOT NULL DEFAULT 0,
  credit_limit NUMERIC(14,2),
  bill_day INTEGER,
  due_day INTEGER,
  icon TEXT,
  color TEXT,
  include_net_worth BOOLEAN NOT NULL DEFAULT TRUE,
  archived BOOLEAN NOT NULL DEFAULT FALSE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  baseline_date DATE,
  statement_amount NUMERIC(14,2),
  statement_date DATE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Categories
CREATE TABLE IF NOT EXISTS categories (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income')),
  keywords TEXT NOT NULL DEFAULT '',
  parent_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
  icon TEXT,
  color TEXT,
  catalog TEXT,
  UNIQUE(name, type)
);

-- Category Rules (Firefly III-style auto categorization)
CREATE TABLE IF NOT EXISTS category_rules (
  id SERIAL PRIMARY KEY,
  match_field TEXT NOT NULL DEFAULT 'note',
  match_type TEXT NOT NULL DEFAULT 'contains',
  keyword TEXT NOT NULL,
  target_type TEXT NOT NULL DEFAULT 'expense',
  category TEXT NOT NULL,
  subcategory TEXT,
  source TEXT NOT NULL DEFAULT 'manual',
  priority INTEGER NOT NULL DEFAULT 100,
  enabled BOOLEAN NOT NULL DEFAULT TRUE,
  hit_count INTEGER NOT NULL DEFAULT 0,
  last_hit_at TIMESTAMPTZ,
  note TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Core transactions table (dual-perspective: cashflow vs transfer vs adjustment)
CREATE TABLE IF NOT EXISTS transactions (
  id SERIAL PRIMARY KEY,
  type TEXT NOT NULL CHECK (type IN ('expense', 'income', 'transfer', 'adjustment')),
  amount NUMERIC(14,2) NOT NULL,
  txn_date DATE NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  subcategory TEXT NOT NULL DEFAULT '',
  note TEXT NOT NULL DEFAULT '',
  payment_method TEXT NOT NULL DEFAULT '',
  counterparty TEXT NOT NULL DEFAULT '',
  description TEXT NOT NULL DEFAULT '',
  source TEXT NOT NULL DEFAULT 'manual',
  source_ref TEXT,
  account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  transfer_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  transfer_pair_id UUID,
  transfer_counterparty TEXT NOT NULL DEFAULT '',
  type_source TEXT,
  type_reason TEXT,
  category_source TEXT,
  category_rule_id INTEGER REFERENCES category_rules(id) ON DELETE SET NULL,
  ledger_id INTEGER NOT NULL DEFAULT 1 REFERENCES ledgers(id) ON DELETE CASCADE,
  original_txn_id INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_txn_date ON transactions(txn_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type_date ON transactions(type, txn_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_category ON transactions(category);
CREATE INDEX IF NOT EXISTS idx_transactions_account ON transactions(account_id);
CREATE INDEX IF NOT EXISTS idx_transactions_transfer_pair ON transactions(transfer_pair_id);
CREATE INDEX IF NOT EXISTS idx_transactions_ledger ON transactions(ledger_id);

-- Wealth / Investment market value snapshots (strictly separated from daily cashflow)
CREATE TABLE IF NOT EXISTS wealth_snapshots (
  id SERIAL PRIMARY KEY,
  account_id INTEGER NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  market_value NUMERIC(14,2) NOT NULL,
  cost_basis NUMERIC(14,2),
  holding_pnl NUMERIC(14,2),
  holding_pnl_pct NUMERIC(8,4),
  cumulative_pnl NUMERIC(14,2),
  daily_pnl NUMERIC(14,2),
  source TEXT NOT NULL DEFAULT 'manual',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_wealth_snapshots_acc_date ON wealth_snapshots(account_id, snapshot_date DESC);

-- Draft transactions queue (for Telegram -> Hermes Agent confirmation flow)
CREATE TABLE IF NOT EXISTS draft_transactions (
  id SERIAL PRIMARY KEY,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  kind TEXT NOT NULL DEFAULT 'transaction' CHECK (kind IN ('transaction', 'transfer', 'snapshot')),
  payload JSONB NOT NULL,
  confidence NUMERIC(4,3) NOT NULL DEFAULT 0.5,
  reason TEXT NOT NULL DEFAULT 'needs_review',
  raw_message TEXT NOT NULL DEFAULT '',
  telegram_chat_id TEXT,
  telegram_message_id TEXT,
  posted_txn_id INTEGER REFERENCES transactions(id) ON DELETE SET NULL,
  posted_snapshot_id INTEGER REFERENCES wealth_snapshots(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_drafts_status ON draft_transactions(status, created_at DESC);

-- Monthly budgets
CREATE TABLE IF NOT EXISTS budgets (
  id SERIAL PRIMARY KEY,
  month TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '',
  amount NUMERIC(14,2) NOT NULL,
  carryover BOOLEAN NOT NULL DEFAULT FALSE,
  ledger_id INTEGER NOT NULL DEFAULT 1 REFERENCES ledgers(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE(month, category, ledger_id)
);

-- Reimbursements
CREATE TABLE IF NOT EXISTS reimbursements (
  id SERIAL PRIMARY KEY,
  title TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'submitted', 'paid')),
  amount NUMERIC(14,2) NOT NULL DEFAULT 0,
  claim_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  pay_account_id INTEGER REFERENCES accounts(id) ON DELETE SET NULL,
  note TEXT NOT NULL DEFAULT '',
  submitted_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- App settings
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO ledgers (id, name, kind) VALUES (1, '日常', 'daily')
ON CONFLICT (id) DO NOTHING;

INSERT INTO settings (key, value) VALUES
  ('large_txn_threshold', '500'),
  ('invest_color_mode', '"intl"'),
  ('currency', '"CNY"'),
  ('default_theme', '"light"')
ON CONFLICT (key) DO NOTHING;
