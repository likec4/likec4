# `@likec4/mcp`

[Documentation](https://likec4.dev/tooling/mcp/)

## Usage

```json
{
  "mcpServers": {
    "likec4": {
      "command": "npx",
      "args": [
        "-y",
        "@likec4/mcp"
      ],
      "env": {
        "LIKEC4_WORKSPACE": "${workspaceFolder}"
      }
    }
  }
}
```

This package starts MCP server using [`stdio`](https://modelcontextprotocol.io/specification/2025-11-25/basic/transports#stdio) transport.

If `LIKEC4_WORKSPACE` environment variable is not set, the current directory will be used as workspace.

### Usage as CLI

Install it globally (or use `npx`):

```sh
npm install -g @likec4/mcp
likec4-mcp -h
```

```
USAGE `likec4-mcp [OPTIONS] [WORKSPACE]`

ARGUMENTS

  `WORKSPACE="."`    change workspace, defaults to current directory, can be set by LIKEC4_WORKSPACE env    <directory>

OPTIONS

                      `--stdio`    use stdio transport (this is default)
                       `--http`    use streamable http transport
              `--port=<number>`    change http port (default: 33335)
  `--allowed-origins=<origins>`    comma-separated origins allowed to call the http server from a browser (default: any)
          `--auth-issuer=<url>`    require an OAuth access token of this authorization server on the http server
        `--auth-resource=<url>`    public URL of the MCP endpoint, advertised to clients (required with --auth-issuer)
    `--auth-audience=<string>`    expected audience of the access tokens (default: the resource)
      `--auth-client-ids=<ids>`    comma-separated OAuth clients whose tokens are accepted (default: any)
      `--auth-scopes=<scopes>`    comma-separated scopes advertised to clients
      `--cache-dir=<directory>`    directory to keep computed layouts between runs (kept in memory by default)
                   `--no-watch`    disable watch for changes (consume less resources if you have static workspace)
                  `--read-only`    do not register the tools that write to the workspace (apply-semantic-layout)
```

## Available tools

- `list-projects`: List all LikeC4 projects in the workspace.
- `read-project-summary`: Project specification, configuration, all elements, deployment nodes and views.
- `search-element`: Fuzzy search of elements and deployment nodes across all projects by id/title/description/link, ranked by relevance; combinable exact filters by kind/shape/tags/metadata.
- `read-element`: Full element details including relationships, includedInViews, deployedInstances, metadata and sourceLocation.
- `read-deployment`: Details of a deployment node or deployed instance.
- `read-view`: Full view details (nodes/edges) and sourceLocation.
- `render-view`: Renders a view as an interactive diagram (pan/zoom/fit) inline in chat, for hosts that support [MCP Apps](https://github.com/modelcontextprotocol/ext-apps).
- `preview-view`: Renders a preview of a LikeC4 view defined by DSL text, against an existing project's real elements, without saving to disk — for iterating on a view before creating or editing it for real.
- `find-relationships`: Direct and indirect relationships between two elements in a project.
- `query-graph`: Query element hierarchy (ancestors, descendants, siblings, children, parent) and relationships (incomers, outgoers).
- `query-incomers-graph`: Get complete graph of all upstream dependencies/producers (recursive incomers).
- `query-outgoers-graph`: Get complete graph of all downstream consumers/dependents (recursive outgoers).
- `query-by-metadata`: Search elements and deployment nodes by metadata key-value pairs with exact/contains/exists matching.
- `query-by-tags`: Search elements and deployment nodes by tags with boolean logic (allOf, anyOf, noneOf).
- `query-by-tag-pattern`: Search elements by tag patterns using prefix, contains, or suffix matching.
- `find-relationship-paths`: Discover all relationship chains between two elements with bounded BFS traversal. Supports `includeIndirect` to control implied relationships.
- `batch-read-elements`: Read summaries of multiple elements in a single request, including links and sourceLocation.
- `subgraph-summary`: Summarize descendants of an element with depth, metadata, and relationship counts.
- `element-diff`: Compare two elements and show differences in properties, tags, metadata, and relationships.
- `removal-impact`: Report what removing an element takes with it (relationships, deployed instances, views, orphans, source references).
- `list-diffs`: List model diffs (`diff` blocks) and the views each diff changes.
- `open-view`: Opens the LikeC4 view (available if MCP is running in the editor)

### MCP vs LeanIX bridge / Draw.io

MCP tools expose the **resolved LikeC4 model** in the workspace (search, graph queries, views). They do **not** generate `@likec4/leanix-bridge` artifacts, run LeanIX sync, or export Draw.io with the **leanix** profile. For that vocabulary, use the **CLI** (`likec4 gen leanix …`, `likec4 sync leanix …`, `likec4 export drawio --profile leanix`) and the Agent Skill reference [`bridge-leanix-drawio.md`](../../skills/likec4-dsl/references/bridge-leanix-drawio.md) in this repository.

## Getting help

We are always happy to help you get started:

- [Join Discord community](https://discord.gg/86ZSpjKAdA) – it is the easiest way to get help
- [GitHub Discussions](https://github.com/likec4/likec4/discussions) – ask anything about the project or give feedback

## Contributors

<a href="https://github.com/likec4/likec4/graphs/contributors">
  <img src="https://contrib.rocks/image?repo=likec4/likec4" alt="LikeC4 contributors" />
</a>

[Become a contributor](../../CONTRIBUTING.md)

## Support development

LikeC4 is a MIT-licensed open source project with its ongoing development made possible entirely by your support.\
If you like the project, please consider contributing financially to help grow and improve it.\
You can support us via [OpenCollective](https://opencollective.com/likec4) or [GitHub Sponsors](https://github.com/sponsors/likec4).

## License

This project is released under the [MIT License](LICENSE)
