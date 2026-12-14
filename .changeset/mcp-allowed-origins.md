---
'@likec4/mcp': patch
'likec4': patch
---

`--allowed-origins` for the MCP http server

`likec4 mcp --http --allowed-origins https://a.example,https://b.example` (or `likec4-mcp`) restricts the
browser origins allowed to call the server: a request with another `Origin` header is rejected with 403, and
CORS only allows the listed origins. Clients that send no `Origin` (CLI agents, IDEs) are not affected. Without
the flag, any origin is still allowed.
