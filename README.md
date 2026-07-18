# HODL

HODL is a self-hosted personal investment portfolio dashboard that unifies Binance, OKX, Coinbase, Charles Schwab, and Firstrade accounts. The first release is intentionally read-only: it normalizes holdings and transactions, converts them into a selected base currency, and calculates portfolio performance without placing trades.

This repository contains a runnable application foundation: a database-backed dashboard, a normalized PostgreSQL schema, password, passwordless email-link, and Google sign-in, real read-only Binance, OKX, and Coinbase integrations, Schwab and Firstrade CSV imports, live market prices, financial calculation services, Docker deployment files, and unit tests.

The `mobile/` directory contains a standalone React + Capacitor iOS client. Its SPA is bundled into the app and calls the versioned `/api/mobile/v1` JSON API; it does not load the deployed website inside a WebView. Mobile authentication uses short-lived access tokens, rotating refresh tokens, revocable device sessions, TOTP MFA, and iOS Keychain storage.

## What is included

- Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4, and shadcn/ui
- Vercel Web Analytics and Speed Insights enabled globally from the root layout
- Responsive dashboard with summary metrics, history chart, allocation charts, holdings, recent transactions, connection health, and last-sync status
- Searchable, sortable, filterable, paginated holdings table
- Pages for login, dashboard, holdings, transactions, accounts, connections, settings, and administration
- Prisma models for users, broker connections, investment accounts, assets, holdings, transactions, snapshots, prices, currency rates, sync jobs, imports, and audit logs
- Real Binance Spot HMAC integration with encrypted credentials, read-only permission enforcement, time synchronization, balances, USDT pricing, 24-hour changes, trade pagination, and 90-day-window deposit/withdrawal history pagination
- Real OKX integration with encrypted credentials, read-only permission enforcement, trading and funding balances, fills, deposits, withdrawals, and shared live market prices
- Real Coinbase API Key integration with encrypted Ed25519/ECDSA credentials, View-only permission enforcement, account balance aggregation, transaction pagination, and Advanced Trade fill normalization
- User-scoped data access for dashboard, holdings, transactions, accounts, connection health, and portfolio snapshots; runtime pages do not use seeded or mock portfolio values
- Schwab OAuth authorization-code flow with CSRF state validation and encrypted token persistence, plus a shared `BrokerAdapter` scaffold for account synchronization
- Replaceable currency-rate and market-data provider contracts
- AES-256-GCM helpers for broker API keys and OAuth tokens
- Auth.js authentication with password registration, verified one-time email links, Google OAuth, automatic Google first-login registration, persisted user/account records, stateless sessions, CSRF protection, optimistic route checks in Proxy, and a second session check in the protected layout
- Per-login session duration: 12 rolling hours by default or 30 rolling days when the user explicitly selects **Keep me signed in**; the preference applies consistently to password, email-link, and Google sign-in
- Passwords protected with versioned `scrypt` hashes, verified-email enforcement, database-backed failed-attempt rate limiting, generic credential errors, and an authenticated Settings flow for existing passwordless users to add a password
- Generic CSV holding validation, row-level errors, SHA-256 file fingerprints, and transaction fingerprinting
- Explicit data-retention controls: API credentials can be disconnected while retaining history or while permanently deleting that connection's synchronized data; Firstrade and Schwab CSV data can be deleted independently with MFA protection
- Docker Compose services for the application and PostgreSQL
- Unit tests for average cost, realized and unrealized P&L, total return, allocations, currency conversion, aggregation, CSV validation, duplicate detection, credential encryption, and Binance, OKX, and Coinbase response normalization

The UI renders only records synchronized into PostgreSQL for the signed-in user. An unconnected account therefore shows honest empty states rather than sample values.

## Architecture

```text
src/
├── app/                         Next.js routes, layouts, Auth.js handler
├── components/                  Product UI and owned shadcn primitives
├── lib/                         Environment, formatting, and lazy Prisma access
└── modules/
    ├── auth/                    Credential encryption and auth services
    ├── broker-connections/      Shared adapter interface and broker adapters
    ├── currency/                Replaceable exchange-rate provider
    ├── imports/                 CSV parsing, validation, and deduplication
    ├── market-prices/           Replaceable market-data provider
    ├── portfolio/               User-scoped data access, aggregation, and performance
    └── sync/                    Queue-ready synchronization runner
prisma/
├── migrations/                 Versioned PostgreSQL schema
└── schema.prisma               Domain model
```

The portfolio module only consumes normalized domain objects; it does not know how Binance, OKX, Coinbase, Schwab, Firstrade, or CSV files represent data. This keeps trading APIs, future brokers, and new price providers from leaking platform-specific behavior into calculations or UI components.

Prisma and environment parsing use lazy getters. Next.js may evaluate server modules while building, so database clients and runtime secrets are not initialized at module import time.

## Local development

Requirements: Node.js 22+, npm, and PostgreSQL 15+ (or Docker).

1. In Google Cloud Console, configure an OAuth consent screen and create an
   **OAuth client ID** for a Web application. For local development, add:

   - Authorized JavaScript origin: `http://localhost:3000`
   - Authorized redirect URI: `http://localhost:3000/api/auth/callback/google`

2. Copy the example environment, generate secrets, and set the Google client
   credentials:

   ```bash
   cp .env.example .env
   openssl rand -base64 32  # AUTH_SECRET
   openssl rand -base64 32  # ENCRYPTION_KEY
   ```

   ```dotenv
   AUTH_GOOGLE_ID="your-client-id.apps.googleusercontent.com"
   AUTH_GOOGLE_SECRET="your-client-secret"
   ```

3. Install packages and initialize the database:

   ```bash
   npm install
   npm run db:generate
   npm run db:deploy
   ```

4. Start the app:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`. New email users choose **Create an account**, set
a password of at least 12 characters, and verify the one-time email link before
password sign-in is allowed. Existing users can sign in with a password, a
single-use email link, or Google. Google can still create an account on the
first verified login. Users whose account predates password support can add one
under **Settings → Security**.

### Connect Binance Spot

1. In Binance API Management, create an API key with **Reading enabled**.
2. Disable **Spot & Margin Trading** and **Withdrawals**. HODL rejects keys with
   either permission enabled. Add an IP allowlist when the server has a stable
   outbound IP.
3. In HODL, open **Connections**, enter the key and secret, and choose
   **Connect and sync Binance**. The secret is encrypted before persistence and
   is never returned to the browser.

The current integration covers the Spot wallet: current balances, market
prices, 24-hour price changes, discovered Spot-pair trades, crypto deposits,
and crypto withdrawals. Binance exposes Spot trades per symbol, not as one
account-wide history endpoint. HODL discovers symbols from current balances,
transfer history, and previously synchronized assets. A fully exited asset that
was only acquired and sold through trading may need an additional historical
symbol discovery/import step. Futures, Margin, Convert, Funding Wallet, and
Simple Earn are separate Binance product APIs and are not represented as Spot
data.

Binance may return HTTP 451 when the HODL server is located in a region where
the Binance.com API is unavailable. Deploy the server in a Binance-supported
region; HODL deliberately does not route credentials through unofficial proxies.

### Connect OKX

1. Open [OKX API settings](https://www.okx.com/account/my-api), create an API
   key, and enable **Read** only.
2. Disable **Trade** and **Withdraw**. Add the server IP allowlist when the
   deployment has a stable outbound IP.
3. In **Connections**, paste the API Key, Secret Key, and Passphrase, then choose
   **Connect and sync OKX**.

HODL aggregates trading and funding balances, fills, deposits, and withdrawals.
Account data syncs after sign-in and every 15 minutes while the app remains
visible and online; live crypto quotes use shared public market connections.

### Connect Coinbase

1. Open [Coinbase API settings](https://www.coinbase.com/settings/api) and create
   a Secret API Key. Ed25519 is recommended.
2. Enable **View** only. Disable **Trade** and **Transfer**, and add the server IP
   allowlist when the deployment has a stable outbound IP.
3. In **Connections**, paste the complete Key Name
   (`organizations/.../apiKeys/...`) and API Secret, then choose
   **Connect and sync Coinbase**.

HODL encrypts the credentials before storage, verifies the key permissions, and
syncs Coinbase balances, completed trades, deposits, withdrawals, transfers,
and rewards. Ed25519 Base64 secrets and ECDSA PEM keys are detected automatically.

### Authorize Charles Schwab

1. Create an application for **Trader API - Individual** in the Schwab Developer
   Portal and wait until it is ready for use.
2. Register an exact HTTPS callback URL ending in `/api/schwab/callback`. Open
   HODL from that same origin when starting authorization.
3. Add the application values to `.env` and restart HODL:

   ```dotenv
   SCHWAB_CLIENT_ID="your-app-key"
   SCHWAB_CLIENT_SECRET="your-app-secret"
   SCHWAB_CALLBACK_URL="https://your-domain.example/api/schwab/callback"
   ```

4. Open **Connections** and choose **Connect Schwab**. Schwab handles the login
   and account-consent screens; HODL stores only encrypted OAuth tokens, never
   the Schwab username or password.

OAuth authorization and token persistence are implemented. Account, position,
balance, and transaction synchronization are the next Schwab integration stage.

## Docker Compose

Create a `.env` with strong values for `POSTGRES_PASSWORD`, `AUTH_SECRET`, and
`ENCRYPTION_KEY`, plus valid `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET` values.
The Google redirect URI must use the public HTTPS domain followed by
`/api/auth/callback/google`. Then run:

```bash
docker compose up --build -d
```

The application waits for PostgreSQL, applies checked-in migrations, and listens on port 3000. Put nginx, Caddy, or another reverse proxy in front of the container for TLS, request-size controls, and network-level rate limiting. Never expose PostgreSQL publicly.

For multiple application replicas, also configure a shared Next.js cache, a stable `NEXT_SERVER_ACTIONS_ENCRYPTION_KEY`, and a deployment ID. A single application container needs none of those additions.

## Validation commands

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
npx prisma validate
```

## Financial calculation assumptions

- Average cost is moving weighted-average cost, not FIFO or specific-lot accounting.
- Buy fees increase cost basis. Sell fees reduce sale proceeds and realized gain.
- Selling more than the current recorded quantity is rejected.
- Deposits and withdrawals are external cash flows, not investment returns.
- Transfers between owned accounts do not create profit or reset cost basis. Matching transfer legs will be linked in a later synchronization phase.
- Staking rewards are modeled as income transactions. Jurisdiction-specific taxable basis is deliberately not inferred.
- Crypto-to-crypto swaps should be normalized as a disposal plus an acquisition once live transaction ingestion is implemented.
- Missing cost basis remains `null`; HODL does not pretend it is zero. Such positions count toward market value but are excluded from unrealized-gain totals and visibly labeled.
- Database amounts use high-precision PostgreSQL decimal columns. Binance strings are converted at the persistence boundary, and values are rounded only for display.
- Currency conversion uses the latest selected-provider rate for current value and the time-appropriate rate for historical transactions/snapshots.

These calculations are portfolio analytics, not tax advice.

## Security model

- Broker credentials are encrypted with a random 96-bit nonce and AES-256-GCM authentication before persistence. `ENCRYPTION_KEY` must decode to exactly 32 bytes and must be backed up separately from the database.
- No secret is named with `NEXT_PUBLIC_`; secrets are never included in browser bundles.
- Binance connections must be created with read-only keys and no withdrawal permission.
- Coinbase connections must use View-only keys with Trade and Transfer disabled.
- Schwab access and refresh tokens share the encrypted credential envelope and are refreshed only on the server.
- Auth.js provides signed, HTTP-only, SameSite cookies and request forgery protection. Production traffic must use HTTPS so cookies are Secure.
- Password hashes use Node.js `scrypt` with a unique random salt. Plaintext passwords are never stored or logged. Repeated failed password attempts are limited by private HMACs of the normalized email and client IP; the raw values are not written to the rate-limit table.
- The web session cookie remains an Auth.js implementation detail. Password verification, session-duration policy, and MFA are separated into server services so a future iOS client can reuse the same authentication rules behind a versioned mobile API. A native app should receive its own short-lived access token and rotated refresh token; it should not parse or reuse the browser cookie.
- Google sign-in is accepted only when Google reports a verified email address. HODL stores the Google account link, email, display name, and profile image, but deliberately does not persist Google access, refresh, or ID tokens because it does not need access to Google services.
- Proxy only performs a fast optimistic redirect. Protected layouts and every future data-access or mutation function must independently verify the session and ownership.
- Destructive connection and imported-data actions require an explicit confirmation, a fresh MFA or recovery code when MFA is enabled, and a redacted audit event. Deletion is scoped to the selected broker connection so matching symbols held at other brokers are untouched.
- Sensitive route handlers must validate request bodies with Zod and use both application-level and reverse-proxy rate limiting before being enabled.
- Do not log request bodies from credential, OAuth, or broker endpoints. The encryption helpers and adapters intentionally expose no debug representation of secrets.

Email possession and Google remain independent recovery paths for password users. HODL's TOTP MFA applies after password, email-link, or Google sign-in; destructive actions still require a fresh code. Production deployments should restrict the Google OAuth consent screen and authorized origins/redirect URIs to domains controlled by the operator.

## Synchronization design

`runBrokerSync()` is a queue-neutral orchestration boundary. It reports deterministic progress while loading accounts, holdings, transactions, and balances through a normalized adapter. The production implementation should:

1. Create a `SyncJob` and acquire a per-connection lock.
2. Decrypt credentials only for the lifetime of the adapter call.
3. Fetch independent broker resources concurrently where rate limits allow.
4. Upsert normalized records transactionally and retain source timestamps.
5. Refresh prices/rates, calculate a snapshot, and mark success.
6. Store sanitized error codes/messages without credential-bearing response bodies.

A cron-driven worker can call this boundary for the MVP. Moving to Redis, RabbitMQ, or a database queue later does not change adapter or portfolio code.

## Next implementation milestones

- Extend Binance coverage to Convert, Funding Wallet, Simple Earn, Margin, and Futures as explicitly separated account types.
- Add an explicit historical-symbol/import workflow for fully exited Spot assets that Binance cannot discover through its symbol-required trade endpoint.
- Complete Schwab refresh rotation, account/position normalization, and transaction pagination.
- Persist sync progress, add retry/backoff and locking, and schedule the worker process.
- Add a production market-data provider, historical exchange rates, and daily snapshots.
- Add audited, rate-limited Zod route handlers for connection, import, and synchronization mutations.
- Add browser-level accessibility and end-to-end tests.

Trading is intentionally outside the MVP. The shared adapter can gain explicit capability flags and a separate, strongly confirmed trading interface later without changing read-only aggregation.
