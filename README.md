# Ledger Studio

双视角个人记账与理财净值追踪系统（**Next.js 15 + React 19 + Tailwind CSS v4 + ECharts 5 + PostgreSQL 16**），支持通过 **Telegram + Hermes Agent** 实现日常自动记账与异常草稿确认。

> 本仓库仅包含系统源代码、数据库 Schema 与脱敏文档，**不包含任何个人账务数据**。

## 设计亮点（对比主流开源方案）

| 开源标杆 | 吸收的核心设计 |
|---|---|
| **Maybe Finance** | 左侧分组导航（收拢为 5 模块）、浅/暗色主题切换、现代净资产与理财总览 UI |
| **Actual Budget** | 清晰的月度预算进度条与流畅的批量重分类交互 |
| **Firefly III** | `category_rules` 自动分类规则引擎与完整 REST API |
| **Beancount / Fava** | 内部转账成对分录（`transfer_pair_id`），理财市值快照严格独立于日常现金流 |

## 核心功能

- **总览仪表盘**：本月收入/支出/结余（严格排除转账与市值调整）、6 个月趋势图、支出分类环形图、预算进度、待确认草稿提醒、「其他支出」占比健康预警
- **日常流水**：按 `txn_date` 精确筛选、搜索、新增/编辑/删除、**批量重分类 / 类型转换**
- **待确认草稿箱**：接收 Hermes Agent 暂存的大额、低置信度、未知去向转账或截图对账项，一键入账或忽略
- **月度预算**：按月设置总预算与分类预算，自动排除转账与投资波动
- **账户与还款中心**：管理银行/储蓄/应收/信用卡/信用消费/房贷账户，支持成对内部转账与还款
- **理财与净值快照**：按平台聚合账户最新市值、持有收益、累计收益与日收益，独立 ECharts 配置占比与对比图
- **分析报表**：多周期（6/12/24 个月）收支趋势、历史支出分类 Top 12、理财市值快照曲线
- **系统设置**：自动分类规则引擎、全量 JSON 备份导出、Hermes Agent API 文档

## 快速启动（Docker Compose）

```bash
cp .env.example .env
# 编辑 .env 设置 POSTGRES_PASSWORD

docker compose up -d --build
```

启动后访问：`http://localhost:3000`

## Telegram + Hermes Agent 集成

参考 [`docs/hermes-skill-template.md`](docs/hermes-skill-template.md) 配置 Hermes Skill：

- `POST /api/transactions` — 清晰小额日常收支直接入账（自动匹配分类规则）
- `POST /api/drafts` — 大额、截图对账、未知去向转账或低置信度项进入待确认草稿箱
- `POST /api/drafts/{id}` — 确认入账（`approve`）或忽略（`reject`）
- `POST /api/transfers` — 成对记录内部转账 / 还款
- `POST /api/wealth/snapshots` — 记录理财市值快照
- `GET /api/reports/monthly?month=YYYY-MM` — 获取已严格分离现金流与非现金流的结构化月报

## SQLite 历史数据迁移（可选）

```bash
python3 scripts/migrate_from_sqlite.py \
  --sqlite /path/to/old-accounting.db \
  --pg "postgresql://ledger:your_password@127.0.0.1:5432/ledger" \
  --reset
```

## 技术栈

- **Frontend / Full-stack**: Next.js 15 (`output: standalone`), React 19, TypeScript 5, Tailwind CSS v4, Lucide Icons
- **Charts**: ECharts 5 (SVG renderer, dark mode sync)
- **Database**: PostgreSQL 16-alpine (`pg`)
- **Deployment**: Docker Compose

## License

MIT
