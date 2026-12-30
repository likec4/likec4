---
'@likec4/mcp': patch
---

MCP tools with an output schema now also return their result as JSON text in `content`, so clients that ignore `structuredContent` no longer see an empty response.
