---
'@likec4/mcp': patch
---

MCP tool schemas now advertise nullable fields as
`anyOf: [{ type: "string" }, { type: "null" }]` instead of `type: ["string", "null"]`,
so clients that accept a single `type` per schema (e.g. Gemini function declarations) no longer
warn or may reject the tools. Fixes [#3705](https://github.com/likec4/likec4/issues/3705).
