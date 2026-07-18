# Contributing to HODL

Thank you for helping improve HODL. The project welcomes focused bug fixes, tests, documentation, accessibility improvements, and clearly scoped read-only provider integrations.

## Before you start

- Search existing issues and pull requests before opening a duplicate.
- For a substantial feature or schema change, open a proposal first so the design and migration path can be discussed.
- Report security problems privately according to [SECURITY.md](./SECURITY.md).
- Never submit real broker credentials, OAuth tokens, account identifiers, portfolio exports, email addresses, or other personal financial data. Tests and screenshots must use synthetic data.

## Development setup

Requirements are Node.js 22+, npm, and PostgreSQL 15+ or Docker. Follow the setup in [README.md](./README.md), then create a focused branch from the current default branch.

Before requesting review, run:

```bash
npm run lint
npm run typecheck
npm test
npm run build
npm run format:check
npx prisma validate
npm --prefix mobile run build
```

If a command is not relevant or cannot run in your environment, explain why in the pull request.

## Contribution guidelines

- Preserve the read-only boundary. A provider integration must reject credentials with trading, transfer, or withdrawal capability whenever the provider exposes that information.
- Keep credentials and raw provider responses on the server. Logs and errors must not expose sensitive values.
- Scope every query and mutation to the authenticated user and verify ownership at the data-access boundary.
- Normalize provider-specific records before they enter portfolio calculations or UI components.
- Add tests for financial calculations, parsing, authorization rules, migrations, and provider response normalization.
- Document user-visible behavior, environment variables, migrations, and known limitations in both READMEs where practical.
- Keep pull requests small enough to review and avoid unrelated formatting or dependency changes.

## Database changes

Include a reviewed Prisma migration for schema changes. Migrations must preserve existing user data, be safe to retry where applicable, and describe rollback or recovery considerations in the pull request. Never include a database dump.

## Licensing

Contributions outside `mobile/` may be distributed under the repository's [GNU AGPL v3.0 license](./LICENSE). Contributions under `mobile/` may be distributed under [Apache License 2.0](./mobile/LICENSE). See [LICENSING.md](./LICENSING.md) for the exact scope.

By submitting a contribution, you accept the [HODL Contributor License Agreement](./CLA.md), including its grant allowing the maintainers to distribute contributions under open-source and separate commercial licenses. You retain ownership of your contribution and confirm that you have the right to submit it.

Project names, artwork, logos, and app icons are governed by [TRADEMARKS.md](./TRADEMARKS.md) and are not automatically licensed as branding for derivative products or services.
