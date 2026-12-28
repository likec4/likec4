# Sequence layout

Canonical task guidance referenced by root AGENTS.md. Read the sections that apply to the task.

## Package-specific instructions

The layout of a sequence view is calculated by `calcSequenceLayout()` in `packages/layouts/src/sequence/`, exported as `@likec4/layouts/sequence`. The same code runs in two places:

- On the server, when a view is laid out: `GraphvizLayoter` in `packages/layouts/src/graphviz/GraphvizLayoter.ts` stores the result in `view.sequenceLayout`.
- In the browser, when a view is shown: `sequenceLayoutToXY()` in the diagram takes `view.sequenceLayout`, and calculates it again when a subflow is collapsed or the view has a manual layout.

### packages/layouts/src/sequence

- This code is bundled into the browser. Import only `@likec4/core` and small libraries that work in any platform; nothing from the rest of `packages/layouts`, which brings Graphviz.
- The result must depend only on the arguments. A difference between the server and the browser shows up as a layout that jumps when the user collapses a subflow.

- `sequence-view.spec.ts` draws the layouts as SVG files in `__snapshots__/`. When a test fails, run it with `-u` and look at the changed pictures: they are the review of a layout change. Commit them only if they look right. For a new case, add a dynamic view to the model in the spec.

### packages/diagram/src/likec4diagram/xyflow-sequence

- `sequence-view-to-xy.ts` contains `sequenceLayoutToXY()`, which converts the layout into XYFlow nodes and edges for `../convert-to-xyflow.ts`. Rendering details, such as the z-index, belong here and not in the layouter.
- `@likec4/layouts/sequence` is the only import from `@likec4/layouts` that is allowed in the diagram. The linter checks this.

### Development

`pnpm dev` in `packages/likec4-spa` does not restart when files in `packages/layouts/src/sequence/` change: they are excluded from `tsx watch` in its `package.json`. The browser gets the change at once and always calculates the layout itself (`import.meta.hot` in `sequence-view-to-xy.ts`). The server keeps the old code until it restarts, so restart it to check what is stored in `view.sequenceLayout`.
