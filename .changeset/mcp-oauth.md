---
'@likec4/mcp': patch
'likec4': patch
---

OAuth sign-in for the MCP http server

`likec4 mcp --http --auth-issuer <url> --auth-resource <url>` (or `likec4-mcp`) requires an access token of the
authorization server on `/mcp`: requests without a valid one get 401, with a `WWW-Authenticate` challenge pointing to
the protected resource metadata served under `/.well-known/oauth-protected-resource`, from which MCP clients start
the sign-in. `--auth-audience`, `--auth-client-ids` and `--auth-scopes` set the expected audience, the accepted
clients and the advertised scopes. Without `--auth-issuer`, nothing changes.
