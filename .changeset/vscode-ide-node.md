---
'likec4-vscode': patch
---

The extension runs the language server and the MCP server with Node.js bundled with the IDE, so Node.js does not have to be installed. If the bundled version is older than 24, the extension uses `node` from PATH. If there is no suitable Node.js, it shows the versions it found and suggests installing a newer one. `likec4.node.path` still takes precedence.
