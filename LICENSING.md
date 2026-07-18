# HODL licensing

HODL uses different licenses for its server and mobile client so that the
self-hosted service remains open while the iOS application can be distributed
through app stores.

| Scope                                                     | License                                |
| --------------------------------------------------------- | -------------------------------------- |
| All files outside `mobile/`, unless a file says otherwise | [GNU AGPL v3.0 only](./LICENSE)        |
| The standalone client under `mobile/`                     | [Apache License 2.0](./mobile/LICENSE) |
| Third-party dependencies and bundled third-party material | Their respective licenses              |

The mobile client communicates with HODL through the versioned HTTP API. The
Apache-2.0 license for `mobile/` does not change the AGPL-3.0-only license of
the HODL server, web application, database code, or APIs.

The software licenses do not grant permission to use HODL names, logos, icons,
or other brand assets as branding for a modified product or hosted service.
See [TRADEMARKS.md](./TRADEMARKS.md).

Commercial licenses for the AGPL-covered portions may be available from the
HODL maintainers. Contributions are governed by [CLA.md](./CLA.md) and the
instructions in [CONTRIBUTING.md](./CONTRIBUTING.md).
