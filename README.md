# HODL

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-blue.svg)](./LICENSE)
[![Mobile: Apache 2.0](https://img.shields.io/badge/mobile-Apache--2.0-green.svg)](./mobile/LICENSE)
[![Status: Alpha](https://img.shields.io/badge/status-alpha-orange.svg)](#project-status)

[简体中文](./README_ZH.md) · [Website](https://hodlboard.com) · [Security](./SECURITY.md) · [Contributing](./CONTRIBUTING.md) · [Licensing](./LICENSING.md)

![HODL — all your investments in one clear view](./public/readme/hodl-overview-en.png)

HODL is a self-hosted, read-only investment portfolio tracker. It brings crypto exchanges and brokerage accounts into one dashboard, normalizes holdings and transactions, converts values into your preferred currency, and calculates portfolio performance.

It never places trades.

> [!WARNING]
> HODL is alpha software for technically experienced self-hosters. Back up your data, use read-only credentials, and verify important records against the original institution. HODL does not provide investment, tax, accounting, or legal advice.

## Highlights

- One portfolio view across Binance, OKX, Coinbase, Charles Schwab, and Firstrade
- Live balances, holdings, transactions, allocation, and performance charts
- Read-only broker integrations with permission checks and encrypted credentials
- Password, email-link, and Google sign-in with optional TOTP MFA
- Responsive Next.js web app plus a native React + Capacitor iOS client
- PostgreSQL + Prisma data model with user-scoped access and audit logs
- CSV validation, duplicate detection, and explicit data-deletion controls
- Docker Compose deployment and 136 unit tests

## Supported data sources

| Provider       | Connection               | Current coverage                                           |
| -------------- | ------------------------ | ---------------------------------------------------------- |
| Binance        | Read-only API            | Spot balances, prices, trades, deposits, and withdrawals   |
| OKX            | Read-only API            | Trading/funding balances, fills, deposits, and withdrawals |
| Coinbase       | View-only API            | Balances, transactions, Advanced Trade fills, and rewards  |
| Charles Schwab | CSV + experimental OAuth | CSV import; OAuth account synchronization is in progress   |
| Firstrade      | CSV                      | Positions and transaction import                           |

The dashboard shows only records synchronized for the signed-in user. Empty accounts remain empty—HODL does not substitute demo portfolio values.

## Architecture

```mermaid
flowchart LR
    Sources["Broker APIs and CSV files"] --> Adapters["Read-only adapters"]
    Adapters --> Database["Normalized PostgreSQL data"]
    Quotes["Market prices and FX rates"] --> Services["Portfolio services"]
    Database --> Services
    Services --> Web["Next.js web app"]
    Services --> API["Mobile API"]
    API --> iOS["Capacitor iOS app"]
```

Provider-specific formats stop at the adapter boundary. Portfolio calculations and UI components consume normalized domain records, making new providers easier to add without rewriting financial logic.

## Quick start

Requirements: Node.js 22+, npm, and PostgreSQL 15+ or Docker.

```bash
cp .env.example .env
npm install
npm run db:generate
npm run db:deploy
npm run dev
```

Generate strong, independent values for `AUTH_SECRET` and `ENCRYPTION_KEY`, then configure at least one authentication provider in `.env`. Open [http://localhost:3000](http://localhost:3000).

For a container deployment:

```bash
docker compose up --build -d
```

Place the application behind HTTPS and never expose PostgreSQL directly to the internet. See [.env.example](./.env.example) for configuration and [mobile/README.md](./mobile/README.md) for iOS development.

## Security essentials

- Use exchange keys with read access only; disable trading, transfers, and withdrawals.
- Broker credentials and OAuth tokens are encrypted with AES-256-GCM before persistence.
- Passwords use versioned `scrypt` hashes; sensitive actions can require fresh MFA.
- Secrets stay server-side and must never use a `NEXT_PUBLIC_` variable.
- Every query and mutation must verify both the session and resource ownership.
- Production deployments require HTTPS, database isolation, rate limiting, updates, and backups.

Report vulnerabilities privately according to [SECURITY.md](./SECURITY.md). Never put live credentials, account identifiers, portfolio exports, or personal financial data in an issue.

## Project status

The foundation—portfolio calculations, normalized records, imports, credential encryption, authentication, and provider normalization—is extensively unit tested. Live synchronization, the iOS client, MFA flows, and self-hosted production operation remain **experimental** until `1.0`.

Current priorities:

- complete Schwab account, position, and transaction synchronization;
- add durable background jobs with locking, retry, and progress tracking;
- expand historical prices, exchange rates, and daily snapshots; and
- add browser-level accessibility and end-to-end coverage.

APIs and database migrations may change before `1.0`. Contributions are welcome—please read [CONTRIBUTING.md](./CONTRIBUTING.md) first.

## Development checks

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
npx prisma validate
npm --prefix mobile run build
```

## License and trademarks

The HODL server, web application, database code, and APIs are licensed under [GNU AGPL v3.0 only](./LICENSE) (`AGPL-3.0-only`). Modified versions offered over a network must provide their corresponding source code to their users. The standalone client under [`mobile/`](./mobile) is licensed separately under [Apache License 2.0](./mobile/LICENSE) for app-store distribution. See [LICENSING.md](./LICENSING.md) for the exact scope. Commercial licenses for the AGPL-covered portions may be available separately.

Software licenses do not grant rights to use HODL names, artwork, logos, or app icons as branding for modified products or hosted services. See the [HODL trademark policy](./TRADEMARKS.md). HODL is not affiliated with or endorsed by any supported exchange, brokerage, Apple, or Google; third-party names and trademarks belong to their owners.
