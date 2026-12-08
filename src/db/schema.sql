-- ============================================================
-- 拾惠工具集 · PostgreSQL Schema
-- 数据库：shihui_tools
-- 说明：所有用户数据通过匿名 user_id 隔离；金额使用 NUMERIC；
--       计算输入/输出与扩展字段使用 JSONB；时间统一 TIMESTAMPTZ。
-- ============================================================

-- 说明：gen_random_uuid() 为 PostgreSQL 13+ 内置函数，无需 pgcrypto 扩展。

-- 匿名用户：由服务端签发 httpOnly 签名 Cookie（tool_uid）
CREATE TABLE IF NOT EXISTS app_users (
  id            UUID PRIMARY KEY,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_seen_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 工具目录：工具箱页面从数据库读取，替代硬编码
CREATE TABLE IF NOT EXISTS tool_catalog (
  tool_key      TEXT PRIMARY KEY,
  name          TEXT NOT NULL,
  subtitle      TEXT NOT NULL,
  url           TEXT NOT NULL,
  category      TEXT NOT NULL,
  status        TEXT NOT NULL CHECK (status IN ('core', 'lab')),
  icon          TEXT NOT NULL,
  accent        TEXT NOT NULL DEFAULT '#1f4e79',
  description   TEXT NOT NULL,
  features      TEXT[] NOT NULL DEFAULT '{}',
  stat          TEXT NOT NULL DEFAULT '',
  sort_order    INTEGER NOT NULL DEFAULT 0,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 算明白：方案快照（每个计算器最多保留 5 条，由 API 层约束）
CREATE TABLE IF NOT EXISTS calc_snapshots (
  id              UUID PRIMARY KEY,
  user_id         UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  calculator_key  TEXT NOT NULL,
  label           TEXT NOT NULL,
  input           JSONB NOT NULL,
  outcome         JSONB NOT NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS calc_snapshots_user_calc_idx
  ON calc_snapshots (user_id, calculator_key, created_at DESC);

-- 订阅猎人：订阅台账
CREATE TABLE IF NOT EXISTS sub_subscriptions (
  id                TEXT PRIMARY KEY,
  user_id           UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  name              TEXT NOT NULL,
  merchant          TEXT NOT NULL,
  amount            NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  cycle             TEXT NOT NULL CHECK (cycle IN ('weekly', 'monthly', 'quarterly', 'semiannual', 'yearly')),
  next_charge_date  DATE,
  confidence        NUMERIC(4, 3) NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
  status            TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'canceled')),
  occurrences       INTEGER,
  last_charge_date  DATE,
  source            TEXT,
  annual_cost       NUMERIC(14, 2),
  category          TEXT,
  payment_method    TEXT,
  notes             TEXT,
  created_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sub_subscriptions_user_idx
  ON sub_subscriptions (user_id, status, updated_at DESC);

-- 订阅猎人：账单导入批次
CREATE TABLE IF NOT EXISTS sub_bills (
  id                UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id           UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  source            TEXT NOT NULL,
  encoding          TEXT,
  file_name         TEXT,
  transaction_count INTEGER NOT NULL DEFAULT 0,
  imported_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS sub_bills_user_idx ON sub_bills (user_id, imported_at DESC);

-- 订阅猎人：原始交易（解析后的账单明细）
CREATE TABLE IF NOT EXISTS sub_transactions (
  id            BIGSERIAL PRIMARY KEY,
  bill_id       UUID NOT NULL REFERENCES sub_bills(id) ON DELETE CASCADE,
  user_id       UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  tx_date       DATE NOT NULL,
  merchant      TEXT NOT NULL,
  amount        NUMERIC(14, 2) NOT NULL CHECK (amount >= 0),
  description   TEXT,
  category      TEXT,
  raw_merchant  TEXT,
  status        TEXT
);
CREATE INDEX IF NOT EXISTS sub_transactions_bill_idx ON sub_transactions (bill_id);
CREATE INDEX IF NOT EXISTS sub_transactions_user_date_idx ON sub_transactions (user_id, tx_date DESC);

-- 订阅猎人：人工标注（校准工作台）
CREATE TABLE IF NOT EXISTS sub_annotations (
  user_id       UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  merchant      TEXT NOT NULL,
  predicted     BOOLEAN NOT NULL DEFAULT false,
  confidence    NUMERIC(4, 3) NOT NULL DEFAULT 0 CHECK (confidence >= 0 AND confidence <= 1),
  actual        BOOLEAN NOT NULL DEFAULT false,
  amounts       NUMERIC(14, 2)[] NOT NULL DEFAULT '{}',
  last_date     TEXT,
  labeled       BOOLEAN NOT NULL DEFAULT true,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, merchant)
);

-- 订阅猎人：分类预算（信封预算）
CREATE TABLE IF NOT EXISTS sub_budgets (
  user_id        UUID NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  category       TEXT NOT NULL,
  monthly_amount NUMERIC(12, 2) NOT NULL CHECK (monthly_amount > 0),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, category)
);

-- 通用：审计日志（仅记录写操作的类型与对象 id，不记录内容）
CREATE TABLE IF NOT EXISTS audit_events (
  id          BIGSERIAL PRIMARY KEY,
  user_id     UUID REFERENCES app_users(id) ON DELETE SET NULL,
  action      TEXT NOT NULL,
  entity      TEXT NOT NULL,
  entity_id   TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS audit_events_user_idx ON audit_events (user_id, created_at DESC);
