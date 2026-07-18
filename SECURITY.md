# Security policy

HODL handles authentication data, encrypted broker credentials, and personal financial records. Please report suspected vulnerabilities privately and do not open a public issue until a fix has been released.

## Supported versions

HODL is currently alpha software. Security fixes are made on the default branch and included in the next release; older commits and self-hosted forks are not separately supported.

## Reporting a vulnerability

Use GitHub's **Report a vulnerability** form in the repository's Security tab. If private vulnerability reporting is unavailable, email `support@hodlboard.com` with the subject `HODL security report`.

Include, when possible:

- the affected commit or release and deployment configuration;
- a clear description of the impact and attack prerequisites;
- minimal reproduction steps or a proof of concept;
- whether any real credentials or personal data may have been exposed; and
- a safe way to contact you for follow-up.

Do not include live broker keys, OAuth tokens, session cookies, passwords, TOTP secrets, recovery codes, private financial data, or database dumps. Replace them with synthetic values.

The maintainer will try to acknowledge a complete report within 5 business days, investigate it, and coordinate disclosure after a fix is available. This is a best-effort open-source project, not a guaranteed incident-response service.

## Security expectations for deployments

- Use only broker credentials that are restricted to read access, with trading, transfers, and withdrawals disabled.
- Keep `AUTH_SECRET`, `ENCRYPTION_KEY`, OAuth secrets, email provider credentials, and the database outside source control.
- Run behind HTTPS, restrict database network access, apply operating-system and dependency updates, and maintain encrypted backups.
- Review broker and identity-provider audit logs, rotate credentials after suspected exposure, and revoke affected mobile sessions.
- Treat portfolio output as informational and verify important records against the original institution.

The project cannot secure modified deployments, third-party infrastructure, leaked operator secrets, or unsupported broker configurations.
