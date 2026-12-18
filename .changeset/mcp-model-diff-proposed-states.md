---
'@likec4/mcp': patch
---

Expose model diffs through MCP:

- Add read-only `read-diff` and `validate-diff` tools to inspect a model diff and check whether it can be applied cleanly.
- Support `diffId` and `mode` (`as-is`, `to-be`, `changes`) on MCP read and query tools to inspect proposed model states without applying the diff.
