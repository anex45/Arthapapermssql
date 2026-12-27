# How to Run arthapaper-msssql Locally

**arthapaper-msssql** is a single-server full-stack application combining **Express + Vite (Angular 21) + Microsoft SQL Server (MSSQL) + Python 3.11 + Native Database JWT Auth**.

> **Safety Notice:** `PAPER_TRADING_ONLY=true` is enforced in code and environment defaults. There are **no live broker order placement endpoints** anywhere in the repository.

---

## Quick Start (First Time Setup)

```bash
# 1. Install dependencies
npm install

# 2. Copy the environment configuration template
cp .env.example .env

# 3. Generate a 64-char encryption key and paste it into CREDENTIALS_ENCRYPTION_KEY in .env
# Linux / macOS:
openssl rand -hex 32
# Windows / Node.js:
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"

# 4. In .env, set your single Microsoft SQL Server connection string:
# MSSQL_CONNECTION_STRING=Server=localhost,1433;Database=UpstoxPaperTradingDB;User Id=sa;Password=your_password;TrustServerCertificate=True;

# 5. Start the full-stack app
npm run develop
```
Open **http://localhost:3000** in your browser.

---

## 1. Microsoft SQL Server (MSSQL) Connection & Migrations

### Single Connection String Format (`MSSQL_CONNECTION_STRING`)

Configure the single `MSSQL_CONNECTION_STRING` in `.env`:

| Environment | Example Connection String |
|---|---|
| **Local SQL Server / Docker** | `Server=localhost,1433;Database=UpstoxPaperTradingDB;User Id=sa;Password=YourPassword123!;TrustServerCertificate=True;` |
| **Local SQL Server Express (Windows Auth)** | `Server=localhost\SQLEXPRESS;Database=UpstoxPaperTradingDB;Trusted_Connection=True;TrustServerCertificate=True;` |
| **Azure SQL Database** | `Server=tcp:yourserver.database.windows.net,1433;Database=UpstoxPaperTradingDB;User Id=admin;Password=YourPassword;Encrypt=True;TrustServerCertificate=False;` |

### How Database Migrations Work

1. **Automatic Schema Migration (Default):**
   When `npm run develop` starts and connects to your SQL Server, it automatically runs table verification and creates all 16 tables (`dbo.users`, `dbo.paper_trades`, `dbo.paper_positions`, `dbo.risk_configs`, etc.) if they do not already exist.

2. **Manual SQL Migration (SSMS / Azure Data Studio / sqlcmd):**
   You can also execute `mssql_schema.sql` directly inside SQL Server Management Studio (SSMS), Azure Data Studio, or via `sqlcmd`:
   ```bash
   sqlcmd -S localhost -U sa -P "YourPassword123!" -i mssql_schema.sql
   ```

3. **Offline / Fallback Mode:**
   If no MSSQL instance is running or `MSSQL_CONNECTION_STRING` is unset, the app automatically runs in a robust in-memory paper trading mode so you can test features immediately.

---

## 2. Authentication (Normal Login & Register for Everyone)

arthapaper-msssql uses standard database authentication with HMAC-SHA256 JWT tokens — identical for every user (including the owner):

1. **Open Registration & Direct Login:**
   - Anyone can create an account from the **Create Account** tab (using a username or email and password of at least 8 characters).
   - Registering logs you straight into your workspace.
   - Passwords are hashed with salted `scrypt` and verified in constant time.
2. **Clear Sign-In Errors:**
   - Signing in with an unregistered account returns `"Account not found. Please create an account first."`.
   - Entering the wrong password returns `"Incorrect password. Please try again."`.
3. **No `.env` Owner Bypass:**
   - There are no `OWNER_USERNAME`, `OWNER_EMAIL`, or `OWNER_PASSWORD` variables required in `.env`.
   - Nobody automatically inherits server `.env` Upstox or Telegram credentials.
4. **Sessions:**
   - Protected `/api/*` routes verify a signed JWT Bearer token kept in browser memory and checked against `dbo.revoked_jtis` on every request.

---

## 3. Development & Production Commands

| Command | Action |
|---|---|
| `npm run develop` (or `npm run dev`) | Starts full-stack Express server (`:3000`) with Vite + Angular 21 HMR and Python strategy engine |
| `npm run build` | Compiles both Angular client (`dist/`) and Node.js server (`server.js`) |
| `npm start` (or `npm run backend:start`) | Runs production bundled server on `http://localhost:3000` |
| `npm run lint` | Runs TypeScript and Angular compiler type checks |

---

## 4. Upstox Data & Telegram Bot (Configured Per User in the App)

Upstox and Telegram credentials are **no longer read from `.env`**. Only `MSSQL_CONNECTION_STRING` and `CREDENTIALS_ENCRYPTION_KEY` (plus optional `JWT_SECRET`) are needed in your local `.env` — if you still have old `OWNER_*`, `UPSTOX_*`, or `TELEGRAM_*` lines in your local `.env`, you can remove them.

- **Replay Mode (No API keys needed):** Click **Use Replay Mode** to practice on market-day candle sessions (`trending_bull`, `trending_bear`, `choppy_range`, `breakout_rally`) across selectable dates and durations.
- **Live Upstox Feeds (Per Account):** After signing in, open **Integrations** and save your own `API Key`, `API Secret`, `Redirect URI`, or daily access token. Credentials are encrypted with AES-256-GCM inside MSSQL (`dbo.user_integrations`), and you can generate/verify tokens and sync live quotes directly from that page.
- **Telegram Bot (Per Account):** In **Integrations**, save your own bot token and chat ID (encrypted in MSSQL) to receive trade alerts and run two-way slash commands (`/status`, `/pnl`, `/positions`, `/suggest`, `/goal`, `/pause`, `/auto`, `/squareoff`).
