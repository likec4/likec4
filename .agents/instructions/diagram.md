# Diagram (`packages/diagram`)

Canonical task guidance referenced by root AGENTS.md. Read the sections that apply to the task.

## Layers

Imports flow upward only; never have a lower layer import from a higher one. The linter checks this, see `packages/diagram/oxlint.config.ts`. It lists the few files that already break the rule; do not add new ones.

- `base/` is the ReactFlow foundation for types, constants, and `BaseXYFlow`; it contains no business logic.
- `base-primitives/` contains concrete Element, Compound, Edge, and Markdown components built on `base/`. New diagram building blocks go here.
- `custom/` supports custom renderer projects. Keep original renderer logic in focused modules and avoid turning this folder into a cross-feature dependency hub.
- `customization/` is the UI slot mechanism: `customizable(name)` registers a slot, `createCustomization` and `customizeComponents` override it. It is a utility layer, so any layer may register a slot. `customization-types.ts` lists the registered slots through type-only imports of their components; this is the only place where it may import from higher layers. The public API is re-exported from `custom/index.ts`. Put `/* @__PURE__ */` before the call, `/* @__PURE__ */ customizable('Name')(…)`: without it an unused slot stays in the built app together with all it imports, as `LikeC4View` did with the CSS for the shadow DOM.
- `overlays/`, `navigationpanel/`, `search/`, and `projects-overview/` are sibling stateful features. Each owns its own XState actor.
- `likec4diagram/` is the top-level diagram engine. It hosts the main machine in `state/machine.ts` and embeds the editor as a child actor when editing is enabled.
- `editor/` is an orthogonal feature injected into `likec4diagram/` through an actor reference. Do not nest it inside `likec4diagram/`. From `likec4diagram/` it takes only types, `typedSystem` and `createViewChange`.
- `context/`, `customization/`, `hooks/`, `components/`, `shadowroot/`, and `utils/` are utility layers used by everything above.
- When adding a new feature, default to a sibling folder under `src/` with its own actor. Promote it into `likec4diagram/` only if it must coordinate with the main machine.

## Component files

- `.tsx` files export only components and types, so React Fast Refresh keeps the state. Hooks, functions and constants go to `.ts` files, also when only one component uses them outside its file. The linter reports it; `packages/diagram/oxlint.config.ts` lists the files that already break the rule, do not add new ones.
- The exception is a context: keep it, its provider and its hooks in one `.tsx` file, do not split it. Files in `src/context/` are allowed, add one from another folder to the config.
- A function that returns a component, such as `customizable`, must be listed there in `wrappers`, or the linter does not see a component.

## Loading on demand

- The search results, the overlays and the editor and compare panels are loaded on first use, through `Lazy*` components next to them (`lazy` with `Suspense`). Render and export the `Lazy*` one; a static import of the component itself from code that is not lazy puts it back into the first load of the built app.
- Only components are lazy. Their state machines are static, because actors are spawned synchronously: a machine must not import, even for a constant, the files with heavy libraries, such as `relationships-browser/layout.ts` with dagre.
- `html` of a rich text has no highlighted code. Show Markdown with `Markdown` or `MarkdownWithRefs`, or use `useRichTextHtml`: they load the highlighter for a code block.
- `e2e/tests/app-config-on-demand.spec.ts` checks it in the built site.

## State management

- XState machines are the default for coordinated or persistent state. Use file patterns such as `actor.ts`, `*Actor.ts`, and `state/machine.ts`.
- To read the state of the diagram actor, define a selector at module level with `selectDiagramContext(fn, compare?)` or `selectDiagramSnapshot(fn, compare?)` and pass it to `useDiagramSelector`. Do not pass a function created during render. Select related values with one selector that returns an object, not with several hooks. The default comparison is shallow: pass `deepEqual` when the selected object contains nested objects. Do not add `useMemo` to keep the result stable, the comparison already does it. Example: `navigationpanel/editorpanel/ChangeAutoLayoutButton.tsx`.
- `@xstate/store` holds small state that is local to one feature and shared by several of its components, such as the sequence outline. Do not use it across features.
- `nanostores` are reserved for ambient reactive concerns such as media queries and container size. Do not use them for feature or model state; that belongs in `@likec4/spa`.
- `useState` and `useReducer` are for transient UI state only, such as hover, focus, and form inputs.

## Public API and app contract

- `packages/diagram/src/index.ts` is the public API.
- Do not treat build output such as `lib/` or `dist/` as active source layers.
- Do not import Vite virtual modules (`likec4:*`) or call the language server from `packages/diagram`.
- `packages/diagram` defines the consumer contract through `LikeC4ModelProvider` and `useLikeC4Model`-style hooks. Data wiring belongs in `packages/likec4-spa` and `packages/vite-plugin`.
