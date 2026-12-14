---
'@likec4/mcp': patch
'likec4': patch
---

`--read-only` for the MCP server

`likec4 mcp --read-only` (or `likec4-mcp --read-only`) does not register the tools and prompts that write to
the workspace (`apply-semantic-layout`, which saves a layout snapshot), for a server shared over http.
