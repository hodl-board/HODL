# HODL

HODL is a self-hosted personal investment portfolio dashboard that unifies Binance, Charles Schwab, and Firstrade accounts. The first release is intentionally read-only: it normalizes holdings and transactions, converts them into a selected base currency, and calculates portfolio performance without placing trades.

This repository contains the first runnable foundation: the complete application shell and seeded dashboard, a normalized PostgreSQL schema, Auth.js Google OAuth registration and sign-in, broker and market-data interfaces, financial calculation services, CSV validation, Docker deployment files, and unit tests.

## What is included

- Next.js 16 App Router, React 19, strict TypeScript, Tailwind CSS 4, and shadcn/ui
- Responsive dashboard with summary metrics, history chart, allocation charts, holdings, recent transactions, connection health, and last-sync status
- Searchable, sortable, filterable, paginated holdings table
- Pages for login, dashboard, holdings, transactions, accounts, connections, imports, and settings
- Prisma models for users, broker connections, investment accounts, assets, holdings, transactions, snapshots, prices, currency rates, sync jobs, imports, and audit logs
- Shared `BrokerAdapter` contract with Binance normalization, a Schwab client scaffold, and a Firstrade manual/CSV source
- Replaceable currency-rate and market-data provider contracts
- AES-256-GCM helpers for broker API keys and OAuth tokens
- Auth.js Google OAuth with automatic first-login registration, persisted user/account records, stateless sessions, verified-email enforcement, CSRF protection, optimistic route checks in Proxy, and a second session check in the protected layout
- Generic CSV holding validation, row-level errors, SHA-256 file fingerprints, and transaction fingerprinting
- Docker Compose services for the application and PostgreSQL
- Unit tests for average cost, realized and unrealized P&L, total return, allocations, currency conversion, aggregation, CSV validation, duplicate detection, credential encryption, and Binance response normalization

The UI uses mock portfolio data by design. The data contracts and service boundaries are the seam where database queries and live broker adapters will replace it.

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
    ├── portfolio/               Aggregation, performance, types, and mock data
    └── sync/                    Queue-ready synchronization runner
prisma/
├── migrations/                 Versioned PostgreSQL schema
├── schema.prisma               Domain model
└── seed.ts                     Demo user, connections, accounts, assets, holdings
```

The portfolio module only consumes normalized domain objects; it does not know how Binance, Schwab, or CSV files represent data. This keeps trading APIs, future brokers, and new price providers from leaking platform-specific behavior into calculations or UI components.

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

   `npm run db:seed` is optional and adds development-only sample portfolio
   data. It is not needed for registration.

4. Start the app:

   ```bash
   npm run dev
   ```

Open `http://localhost:3000`. Choose **Continue with Google**. On the first
successful login HODL creates a real user record automatically; later logins
reuse that account.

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
- Database amounts use high-precision PostgreSQL decimal columns. The current UI mock and pure calculation helpers use JavaScript numbers; live persistence code should convert at the module boundary and round only for display.
- Currency conversion uses the latest selected-provider rate for current value and the time-appropriate rate for historical transactions/snapshots.

These calculations are portfolio analytics, not tax advice.

## Security model

- Broker credentials are encrypted with a random 96-bit nonce and AES-256-GCM authentication before persistence. `ENCRYPTION_KEY` must decode to exactly 32 bytes and must be backed up separately from the database.
- No secret is named with `NEXT_PUBLIC_`; secrets are never included in browser bundles.
- Binance connections must be created with read-only keys and no withdrawal permission.
- Schwab access and refresh tokens share the encrypted credential envelope and are refreshed only on the server.
- Auth.js provides signed, HTTP-only, SameSite cookies and request forgery protection. Production traffic must use HTTPS so cookies are Secure.
- Google sign-in is accepted only when Google reports a verified email address. HODL stores the Google account link, email, display name, and profile image, but deliberately does not persist Google access, refresh, or ID tokens because it does not need access to Google services.
- Proxy only performs a fast optimistic redirect. Protected layouts and every future data-access or mutation function must independently verify the session and ownership.
- Destructive connection actions use an explicit confirmation dialog. Live implementations must write a redacted audit event.
- Sensitive route handlers must validate request bodies with Zod and use both application-level and reverse-proxy rate limiting before being enabled.
- Do not log request bodies from credential, OAuth, or broker endpoints. The encryption helpers and adapters intentionally expose no debug representation of secrets.

Google controls sign-in recovery and MFA for Google-authenticated accounts. Production deployments should restrict the OAuth consent screen and authorized origins/redirect URIs to domains controlled by the operator.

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

- Replace the remaining mock portfolio reads with user-scoped database queries and a formal data-access layer.
- Implement signed Binance REST requests, pagination, deposits/trades, and computed crypto cost basis.
- Complete Schwab OAuth authorization, refresh rotation, account/position normalization, and transaction pagination.
- Add the interactive CSV preview/mapping/correction Server Actions and imported-file storage.
- Persist sync progress, add retry/backoff and locking, and schedule the worker process.
- Add a production market-data provider, historical exchange rates, and daily snapshots.
- Add audited, rate-limited Zod route handlers for connection, import, and synchronization mutations.
- Add browser-level accessibility and end-to-end tests.

Trading is intentionally outside the MVP. The shared adapter can gain explicit capability flags and a separate, strongly confirmed trading interface later without changing read-only aggregation.
