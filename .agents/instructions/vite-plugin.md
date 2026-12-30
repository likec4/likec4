# Vite plugin (`packages/vite-plugin`)

Canonical task guidance referenced by root AGENTS.md. Read the sections that apply to the task.

This package is the data and RPC bridge between `@likec4/spa` and other consumers and `@likec4/language-services`. It owns the `likec4:*` virtual modules and the birpc channel over Vite HMR.

## Layers

- `src/index.ts` is the public plugin entry. It re-exports `LikeC4VitePlugin` and `LikeC4VitePluginOptions`. Keep the surface minimal.
- `src/plugin.ts` is the plugin factory. It wires `resolveId`, `load`, and `configureServer`, and registers the virtual-module list. New virtual modules must be added to its registration arrays.
- `src/internal.ts` is exported through the `./internal` subpath and consumed by generated virtual-module code and by `packages/likec4` static-site build. It re-exports nanostores helpers, `createRpc`, and `createHooksForModel`. Treat this as a stable contract because generated code in the wild depends on it.
- `src/virtuals/` contains the virtual module loaders. Keep each file focused on its own related `likec4:*` ids and use `_shared.ts` helpers; do not import one loader from another.
- `src/docs/` is a Vite plugin of its own for the docs (`likec4:docs`, `likec4:docs-content`, `likec4:doc`), returned together with the main one. It takes the language services from the main plugin, only in `load` and `configureServer`: Vite runs `configResolved` of all plugins at once, so they may not be there yet.
- `src/rpc/` contains server-side birpc setup. `protocol.ts` is the typed contract, `rpc.ts` wires `enablePluginRPC` over `server.hot`, and `src/rpc/functions/` contains handlers such as `updateView.ts` and `calcAdhocView.ts`.
- `src/modules.d.ts` contains ambient TypeScript declarations for every `likec4:*` id. It is required for IDE/type-check and published through the `./modules` subpath.

## Adding new functionality

- New virtual module: create a file in `src/virtuals/`, export a `VirtualModule` or `ProjectVirtualModule` with a unique `likec4:*` id and a `load()` returning generated code, register it in `src/plugin.ts`, and declare its module type in `src/modules.d.ts`.
- New RPC method: add the signature to `src/rpc/protocol.ts`, implement the handler in `src/rpc/functions/`, and wire it into `createBirpc` in `src/rpc/rpc.ts`. The client wrapper in `src/virtuals/rpc.ts` picks up the new method through the protocol type.
- All virtual ids use the `likec4:*` prefix. Project-scoped ids include the project id, such as `likec4:model/{projectId}`.
- Application options (`title`, `theme`, `useHashHistory`, `webcomponentPrefix`, `customization`) are top-level plugin options validated by `LikeC4AppOptionsSchema` in `src/app-options.ts`; `appConfig` is a deprecated alias. `likec4:app-config` exposes them to the SPA, and `likec4:customization` default-imports the user's customization file. The plugin does not read `likec4.app.config.*`: the CLI loads that file with the code in `packages/likec4-spa/vite/app-config/` and passes the result as plugin options. A new option shared by CLI commands goes to the schema there and to `resolveAppConfig`.

## Boundaries

- Do not import from `@likec4/diagram`; this is a Vite/Node-side package, not a UI package.
- Imports from `@likec4/language-server` in `packages/vite-plugin` must be type-only. The linter checks this rule and the one above, see `packages/vite-plugin/oxlint.config.ts`.
- The runtime language service instance comes from `@likec4/language-services/node` (`fromWorkspace`) or through the `languageServices` plugin option.
- RPC is dev-only. Generated code in `virtuals/rpc.ts` guards on `import.meta.hot`, and handlers are registered in `configureServer` only.
- Do not assume RPC is available in production builds; in build mode virtual modules are inlined as static JSON.
- Markdown of docs becomes HTML here (`src/docs/render-doc.ts`), with `markdownToHtml` of core. Do not resolve `[[refs]]` in it: they stay anchors that the app resolves against its current model, otherwise a model change leaves stale titles in the HTML.
