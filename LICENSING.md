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

## License history

Apache-2.0 applies to the `mobile/` source as distributed in commit
[`2865075`](https://github.com/hodl-board/HODL/commit/286507568406229b20099c185629ee14cd9c0e6b)
and later. Earlier commits remain available under the license terms published
with those commits. Rewriting Git history does not revoke licenses already
granted for an earlier version.

The software licenses do not grant permission to use HODL names, logos, icons,
or other brand assets as branding for a modified product or hosted service.
See [TRADEMARKS.md](./TRADEMARKS.md).

Commercial licenses for the AGPL-covered portions may be available from the
HODL maintainers. Contributions are governed by [CLA.md](./CLA.md) and the
instructions in [CONTRIBUTING.md](./CONTRIBUTING.md).
