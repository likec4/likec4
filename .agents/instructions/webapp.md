# Webapp architecture

Canonical task guidance referenced by root AGENTS.md. Read the sections that apply to the task.

## App ↔ Language Server Architecture

The webapp talks to the Language Server through three layered packages. When extending the flow, pick the right layer:

- `packages/diagram` is the UI contract. It renders diagrams from a `LikeC4Model`, defines the consumer contract via `LikeC4ModelProvider` in `packages/diagram/src/LikeC4ModelProvider.tsx`, and exposes `useLikeC4Model`-style hooks. It must not know how data is fetched, stored, or mutated.
- `packages/likec4-spa` is the UI host. It materializes the diagram into a runnable app, imports `likec4:*` virtual modules, wraps them in nanostores for HMR reactivity, and mounts `LikeC4ModelProvider` around the diagrams. See `packages/likec4-spa/src/context/`.
- `packages/vite-plugin` is the data and RPC bridge. It owns the `likec4:*` virtual modules in `packages/vite-plugin/src/virtuals/` and the birpc channel between SPA and Language Server over Vite HMR in `packages/vite-plugin/src/rpc/rpc.ts` and `packages/vite-plugin/src/virtuals/rpc.ts`.

Dev-mode flow: `SPA → likec4:rpc (birpc over import.meta.hot) → vite-plugin (server.hot.on) → @likec4/language-services → updated likec4:model → HMR → SPA nanostore → diagram re-renders`.

In production builds (`likec4 build`), RPC is absent and virtual modules are inlined as static JSON. The diagram is read-only.

### Where to make changes

- New visual feature, no new data: change `packages/diagram` only.
- New data shape from the model: add a virtual module in `packages/vite-plugin`, surface a hook or atom in `packages/likec4-spa`, then consume it in `packages/diagram`.
- New action that mutates the model through a round trip to the LSP: add an RPC method in `packages/vite-plugin/src/rpc`, then call it from `packages/likec4-spa`.
- Do not import `@likec4/language-server` directly from `packages/likec4-spa`; always go through the vite-plugin RPC.

## Rules of the packages

Then read the rules of each package you change:

- [Diagram](diagram.md): `packages/diagram`.
- [SPA](spa.md): `packages/likec4-spa`, with the docking shell.
- [Vite plugin](vite-plugin.md): `packages/vite-plugin`, virtual modules and RPC.
- [Packaging](packaging.md): how these packages get into `likec4`. Read it for builds, dependencies and exports.
