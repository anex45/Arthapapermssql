# ArthaPaper Architecture & System Reference

ArthaPaper (`PAPER_TRADING_ONLY=true`) is an NSE equity intraday paper-trading workbench designed for realistic strategy backtesting, automated bracket simulation, statutory fee accounting, and multi-user encrypted credential storage.

---

## 1. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend SPA** | Angular 21 (`ng g c` 4-file components, standalone Signals, Tailwind CSS v4, Lucide Angular, custom SVG/CSS charts) | Responsive Light/Dark trading desk, Command Palette (`Ctrl+K`), SSE real-time updates, Strategy Lab & P&L attribution |
| **Backend API** | Node.js, Express 4 (`server.ts`), TSX / ESBuild | Single-process HTTP + SSE server, JWT auth gate, per-user rate limiting, Vite (`@analogjs/vite-plugin-angular`) host |
| **Database & Schema** | Microsoft SQL Server (MSSQL) via `mssql` (`MSSQL_CONNECTION_STRING`) + schema metadata from `drizzle-orm` | Persistent ledger across 16 `dbo.*` relational tables isolated by `user_id` with automatic parameterized T-SQL and offline in-memory fallback |
| **Authentication** | Database `users` table + `scrypt` hashing + HMAC-SHA256 App JWTs | Local DB-only auth with JWT revocation table (`revoked_jtis`) checked on every protected `/api/*` request |
| **Credential Vault** | Node `crypto` AES-256-GCM | Per-user encrypted storage of Upstox, Telegram, and optional MSSQL strings |
| **Quantitative Engine** | Python 3.11 (100% standard library in `/python/*.py`) | Indicators, NSE MIS charge math, bar-by-bar backtester, Monte Carlo optimizer, Strategy Arena, and sandboxed custom strategy runner |

---

## 2. High-Level Request & Data Flow

```
  Browser (Angular 21 SPA + /shared TypeScript Enums/DTOs)
     │
     ├──► REST JSON + Bearer App JWT ──► Express Gate (server.ts -> server/routes/api.routes.ts)
     │                                       │
     │                                       ├─► Controllers (server/controllers/*.controller.ts)
     │                                       │        │
     │                                       │        ▼
     │                                       │   BLL Services (server/bll/*.bll.ts)
     │                                       │        ├─► Python 3.11 Quant Engine (/python/*.py)
     │                                       │        ├─► Upstox / Telegram / Paper Engine
     │                                       │        ▼
     │                                       │   DAL Repositories (server/dal/*.dal.ts)
     │                                       │        │
     │                                       │        ▼
     │                                       └──► Parameterized T-SQL ──► MSSQL (16 dbo.* tables)
     └──◄ SSE Stream (/api/stream) ◄─────────────────┘
```

---

## 3. Directory Map

```text
.
├── server.ts                    # Minimal Express bootstrap mounting API router & Vite/static assets
├── shared/                      # Shared TypeScript standard enums & DTO interfaces (Frontend + Backend)
│   ├── enums.ts                 # NavTab, TradeDirection, RiskTier, AlertCondition, AutoStrategySource, etc.
│   ├── types.ts                 # Cross-layer TypeScript request/response & domain DTOs
│   └── index.ts                 # Barrel export
├── angular.json                 # Angular 21 CLI workspace & ng g c 4-file schematics config
├── tsconfig.app.json            # Strict Angular template & TypeScript 5.9 config
├── package.json                 # Scripts (dev, build, start, lint) & dependencies (Drizzle ORM, Angular 21)
├── mssql_schema.sql             # Idempotent 16-table MSSQL DDL script
├── .env.example                 # Minimal environment template (MSSQL_CONNECTION_STRING + encryption key)
├── HOW_TO_RUN.md                # Local 1-terminal run guide for MSSQL + DB JWT auth
├── ARCHITECTURE.md              # This architecture reference
├── server/
│   ├── routes/
│   │   └── api.routes.ts        # Express router wiring /api/* endpoints & JWT/Owner guards to controllers
│   ├── controllers/             # HTTP Controllers (parse/validate HTTP requests, call BLL, format responses)
│   │   ├── http.ts
│   │   ├── auth.controller.ts
│   │   ├── system.controller.ts
│   │   ├── trading.controller.ts
│   │   ├── strategy.controller.ts
│   │   ├── workspace.controller.ts
│   │   └── integrations.controller.ts
│   ├── bll/                     # Business Logic Layer (domain workflows, fee math, Python orchestration)
│   │   ├── auth.bll.ts
│   │   ├── system.bll.ts
│   │   ├── trading.bll.ts
│   │   ├── strategy.bll.ts
│   │   ├── workspace.bll.ts
│   │   └── integrations.bll.ts
│   ├── dal/                     # Data Access Layer (MSSQL parameterized queries & row serializers)
│   │   ├── trading.dal.ts
│   │   └── workspace.dal.ts
│   ├── auth.ts                  # JWT sign/verify, scrypt hashing, AES-256-GCM vault, role checks
│   ├── db.ts                    # Drizzle DB instance, seed helpers, risk config loader & serializers
│   ├── paperEngine.ts           # Replay cursor, live market sync, MIS bracket simulation, auto-trader
│   ├── fees.ts                  # Exact NSE equity intraday (MIS) statutory charges & reverse-target solver
│   ├── instruments.ts           # NSE watchlist universe & synthetic intraday replay scenarios
│   ├── pythonRunner.ts          # Allowlisted execFile('python3') bridge + env scrubbing for custom code
│   ├── sourceArchive.ts         # Pure-Node ZIP generator for authenticated project source downloads
│   ├── upstoxService.ts         # Upstox v2 OAuth / v3 notifier / read-only quote fetcher
│   └── telegramService.ts       # Two-way Telegram alerts & command parser (/status, /pnl, /squareoff)
├── python/
│   ├── common.py                # Shared indicators (EMA, VWAP, RSI, ATR, ADX, Regime) & NSE fee math
│   ├── intraday_scanner.py      # 6-strategy confluence scorer across NSE universe
│   ├── backtest_engine.py       # Bar-by-bar intraday simulator + trailing SL + time-of-day heatmap
│   ├── custom_runner.py         # AST-sandboxed custom Python strategy validator & simulator
│   ├── goal_planner.py          # Reverse-target solver generating Conservative/Balanced/Aggressive plans
│   ├── optimizer_montecarlo.py  # Parameter grid search & Monte Carlo drawdown stress tester
│   ├── strategy_arena.py        # Head-to-head comparison of individual strategies vs combined confluence
│   ├── portfolio_analytics.py   # Correlation matrix, sector concentration & portfolio VaR
│   ├── mssql_schema.sql         # Optional local SQL Server backup DDL
│   └── mssql_sync_exporter.py   # Optional legacy MSSQL sync script
└── src/
    ├── main.ts                  # Angular standalone bootstrapApplication entrypoint
    ├── db/                      # Table schema metadata, parameterized MSSQL engine & in-memory fallback
    └── app/
        ├── app.component.*      # Root 4-file shell (.ts/.html/.css/.spec.ts)
        ├── app.config.ts        # Zone change detection & providers
        ├── models/              # Re-exports /shared TypeScript enums, DTOs & INR formatting
        ├── pipes/               # Standalone InrPipe (inr.pipe.ts + inr.pipe.spec.ts)
        ├── services/            # Injectable ApiService, AuthService, WorkspaceService (+ .spec.ts)
        ├── components/          # 4-file ng g c shared components (.component.ts/.html/.css/.spec.ts)
        └── views/               # 18 4-file ng g c feature views (.component.ts/.html/.css/.spec.ts)
```

---

## 4. Security & Isolation Architecture

1. **Every Backend `/api/*` Route Checked:**
   - All `/api/*` endpoints pass through `app.use('/api', ...)` in `server.ts`.
   - Only explicit onboarding/webhook endpoints sit in `PUBLIC_API_ROUTES` (`/api/health`, `/api/auth/status`, `/api/auth/login`, `/api/auth/register`, `/api/upstox/callback`, `/api/upstox/notifier`).
   - All other endpoints require a valid signed **App JWT Bearer token** verified against `revoked_jtis` in the database.
2. **Per-User Row Isolation:**
   - Every trading, journal, alert, watchlist, playbook, routine, risk config, and custom strategy table carries `user_id` referencing `users.id` (`ON DELETE CASCADE`).
   - Queries always filter with `eq(table.userId, req.authUser.id)`.
3. **Per-User Credentials (No Shared Broker Env Secrets):**
   - Server startup never preloads Upstox or Telegram credentials from `.env`.
   - Every user (including admins) manages their own AES-256-GCM encrypted Upstox and Telegram credentials in `user_integrations` or unlocks Replay Practice Mode. Runtime integration state is synced strictly from the active user's database row and cleared on sign-out.
4. **Encrypted Credential Vault:**
   - `user_integrations` encrypts Upstox, Telegram, and MSSQL strings with **AES-256-GCM** keyed from `CREDENTIALS_ENCRYPTION_KEY`.
   - Raw secrets are never returned to the frontend after saving — only masked previews.
5. **Strict Paper-Trading Guardrail:**
   - `PAPER_TRADING_ONLY = true` is hardcoded; `upstoxService.ts` strictly performs read-only profile verification, OAuth/token exchange, and market quote fetches.
6. **Sandboxed Custom Python Runner (`python/custom_runner.py`):**
   - Core `/python/*.py` repo files remain **read-only** over HTTP via an explicit filename allowlist (`ALLOWED_VIEW_SCRIPTS`).
   - User strategies are stored per-user in MSSQL (`dbo.custom_strategies`) and executed inside `custom_runner.py`:
     - **AST Static Validator** rejects disallowed imports (only `math`, `statistics`, `collections`, `datetime`, `itertools`, `functools`, `typing`, `common` allowed), rejects dangerous builtins (`open`, `exec`, `eval`, `compile`, `__import__`, `getattr`, `setattr`, `delattr`, `globals`, `locals`), and blocks private/dunder attribute access (`__...`).
     - **Subprocess Env Scrubbing** (`server/pythonRunner.ts`) strips database passwords, encryption keys, Upstox, and Telegram env vars before spawning `python3` with strict timeout and buffer limits.

---

## 5. MSSQL Schema (16 `dbo.*` Tables)

- **Auth & Vault:** `users`, `revoked_jtis`, `user_integrations`, `integration_state`, `telegram_logs`
- **Paper Desk & Ledger:** `paper_positions`, `paper_trades`, `trade_tags`, `risk_configs`, `decision_logs`
- **Workspace & Learning:** `price_alerts`, `watchlists`, `playbook_notes`, `daily_routines`
- **Strategy Engine:** `strategy_runs`, `custom_strategies`

---

## 6. NSE Intraday Fee Simulation Formula

All trades (manual, auto-trader, backtester, and custom Python strategies) use realistic Indian equity MIS charges via `server/fees.ts` and `python/common.py`:

- **Brokerage:** `min(₹20, 0.03% of leg turnover)` per buy/sell leg
- **STT:** `0.025%` on sell turnover
- **Exchange Txn Charge:** `0.00297%` on total turnover
- **SEBI Turnover Fee:** `₹10 / crore` (`0.0001%`)
- **Stamp Duty:** `0.003%` on buy turnover
- **GST:** `18%` on `(brokerage + exchange_txn + sebi)`
- **Paper Slippage:** configurable `paper_slippage_bps` (default `5 bps`) on total turnover
