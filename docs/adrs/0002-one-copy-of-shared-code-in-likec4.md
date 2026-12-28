---
type: Architecture Decision Record
title: 'ADR-0002: One copy of shared code inside the likec4 package'
description: The app, likec4/react and the Node API are built separately, but import the core, the diagram, the styles and the stateful libraries from one place.
status: accepted
date: 2026-12-28
tags: [adr, packaging, likec4, spa, react]
---

# 2. One copy of shared code inside the `likec4` package

## Context

The `likec4` package contains several outputs that are built separately: the CLI and the Node API, the app
(`__app__`), the React components (`likec4/react`) and the code that the Vite plugin generates. Vite puts the app,
the generated code and the customization file of the user together on the machine of the user.

A bundler resolves imports per build. By default every output gets its own copy of what it imports. For pure
functions this costs only size. For code with identity or state it breaks at run time:

- `instanceof LikeC4Model` is false for a model that was created by another copy of the core.
- A React context from one copy is not visible to a hook from another. The projects map failed in the built app with
  React Flow error 001, because its provider came from the app and the diagram read the context inside `likec4/react`
  ([#3712](https://github.com/likec4/likec4/pull/3712)).

These errors do not appear in development, where everything is loaded from sources and there is one copy anyway.
They show up only in the built app.

## Decision

Code that is shared between the outputs has one owner. All other outputs import it and keep the import external.

| Code                                                                            | Owner                                              | How the others get it                                                    |
| ------------------------------------------------------------------------------- | -------------------------------------------------- | ------------------------------------------------------------------------ |
| `@likec4/core`                                                                  | `likec4/core/*`, a separate build for any platform | the import is rewritten to `likec4/core/*`                               |
| `@likec4/layouts`                                                               | `likec4/layouts`                                   | the import is rewritten; the browser uses only `likec4/layouts/sequence` |
| `@likec4/diagram` and xyflow                                                    | `likec4/react`                                     | from `likec4/react`; xyflow values through `@likec4/diagram/custom`      |
| Generated Panda functions                                                       | `likec4/styles/*`                                  | the import is rewritten to `likec4/styles/*`                             |
| React, Mantine, xstate and other libraries used by both the app and the diagram | `dependencies` of `likec4`                         | external in both bundles                                                 |

Packages in the monorepo still import `@likec4/core`, `@likec4/layouts`, `@likec4/diagram` and `@likec4/styles`. Only the builds rewrite
the imports.

The way to do it for each package is in the [packaging rules](../../.agents/instructions/packaging.md).

## Alternatives

- **Let every output bundle its own copy.** This is the default and needs no configuration. It is what caused the
  errors above, and `vite-plugin/internal` alone was 1.15 MB instead of 40 KB
  ([#3574](https://github.com/likec4/likec4/pull/3574)).
- **Keep `@likec4/core` a runtime dependency of `likec4`.** This was the case before #3574, but the bundled outputs
  still had their own copies next to it.
- **Bundle the core into the Node build and share its chunks.** Imports of `node:module` and `node:crypto` leaked
  into the browser chunks (#3574). This is why the core has its own build.

## Consequences

- `likec4/core/*` and `likec4/styles/*` are public exports. They cannot be removed without a breaking change.
- `@likec4/core` is still published. A project that imports both `likec4` and `@likec4/core` has two copies, and
  `instanceof` between them fails. Docs and examples use `likec4/core/*`.
- A new library used by the app and the diagram must be declared in three packages with the same version.
  `pnpm check:react-bundle-deps` checks this.
- The linter reports values imported from `@xyflow/*` in the app. Nothing checks the rest automatically, so after a
  change of the builds look for a second copy in the output, and check the built app, not only the dev server.
- Two outputs are exceptions and bundle everything: the web component (`likec4 gen webcomponent`) and the UI of the MCP
  server (`@likec4/mcp`). Each is one self-contained script and shares no objects with the other outputs.
