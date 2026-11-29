# `@likec4/cli-services`

> [!WARNING]
> This package is private. It is not published to npm.

Node client for the LikeC4 CLI. The VS Code extension uses it to run `likec4` as an API, and the published `likec4` package bundles the session protocol. Other Node hosts, such as the MCP server, can import the same client.

## Resolve the CLI

`resolveLikec4Cli` finds the CLI for a workspace:

1. An explicit path, for example `likec4.cli.path`. A missing file is an error.
2. The `likec4` package visible from each search folder, through Node's `node_modules` lookup. `NODE_PATH` and global folders are ignored.
3. Yarn PnP: `yarn likec4` from the directory that contains `.pnp.cjs`.

It returns `null` when nothing is found. A global `likec4` on `PATH` is ignored, because its version is unknown. Pass that binary as the explicit path.

`resolveInstallCommands` returns the package-manager commands that install `likec4` and Playwright Chromium. `describeLikec4Cli` formats a resolved CLI for logs.

## Image export sessions

`createImageExportSession` keeps one `likec4 export png --session` process open. Requests are serialized. Each request sets `format` to `png` or `jpeg`, and a later request in the same session can choose the other. JPEG requests may also set `quality` from 1 to 100. Changing the workspace, project, timeout, or CLI replaces the process.

A `sessionTimeoutMinutes` of `0`, a missing CLI, or a CLI that does not know `--session` uses the host's one-shot export.

The default launcher is `nano-spawn` with `preferLocal`, so a project-local `likec4` wins over a binary on `PATH`, including Windows `.cmd` shims.

```ts
import { createImageExportSession } from '@likec4/cli-services'

const session = createImageExportSession({
  resolveCommand,
  commandKey,
  describeCommand,
  toCapture,
  oneShot,
})

const image = await session.render(request)
session.dispose()
```

The CLI speaks newline-delimited JSON on stdin and stdout. `encodeExportSessionMessage` and `parseExportSessionRequest` are the shared codec.
