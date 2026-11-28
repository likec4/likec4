---
'likec4': patch
'likec4-vscode': patch
'@likec4/cli-services': patch
'@likec4/language-services': patch
---

**Save as PNG** and **Copy as PNG** keep the LikeC4 CLI and browser open between exports, so the next diagram does not pay for startup again. `likec4.export.sessionTimeout` sets how many minutes to keep them (default 10). `0` closes the process after every export.

`@likec4/cli-services` is the client for that session. It also resolves whether the LikeC4 CLI is installed in a project. The VS Code extension uses it, and the MCP server can use the same API. The client starts the CLI with the project's own binary when one is installed.

`likec4 export png --session` serves those repeated captures: one Vite server, one browser, and a JSON request per view on stdin. The process exits when stdin closes or `--idle-timeout` elapses.

`LikeC4.syncDocumentsFromDisk()` re-reads workspace sources from disk and returns a revision that changes when a document changes, so a long-lived process can capture what was just saved.
