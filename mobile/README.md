# HODL for iOS

This directory contains the standalone React SPA bundled into the native iOS
application by Capacitor. It does not load the deployed HODL website. All data
is requested from the versioned `/api/mobile/v1` JSON API.

[Source code](https://github.com/hodl-board/HODL/tree/main/mobile) · [HODL website](https://www.hodlboard.com)

## Configure

Copy `.env.example` to `.env.local` and set the public HTTPS origin of the HODL
server:

```dotenv
VITE_API_BASE_URL="https://hodl.example.com"
```

Production builds currently use `https://www.hodlboard.com` from the committed
`.env.production`. Change that file if the deployment origin changes.

On the server, add browser origins used for local mobile development:

```dotenv
MOBILE_ALLOWED_ORIGINS="http://localhost:5173"
```

The packaged iOS origin `capacitor://localhost` is allowed automatically.

## Develop and build

```bash
npm install
npm run dev
npm run sync
npm run open:ios
```

`npm run sync` creates a production web build and copies it into the Xcode
project. The native `SecureSession` plugin stores the rotating refresh token in
the iOS Keychain with `ThisDeviceOnly` protection. The short-lived access token
is kept in memory only.

Before running the app, apply the repository's Prisma migrations to the server
database. Xcode also needs a valid development team and a Bundle ID owned by
that team.

## License

The standalone client in this directory is licensed under the
[Apache License 2.0](./LICENSE). The HODL server, web application, database
code, and APIs remain licensed under AGPL-3.0-only; see
[LICENSING.md](../LICENSING.md). The software licenses do not grant permission
to use HODL names, logos, or app icons as branding for a modified app or hosted
service. See [TRADEMARKS.md](../TRADEMARKS.md).
