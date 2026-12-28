# Sequence layouter workbench

Canonical task guidance referenced by root AGENTS.md. Read the sections that apply to the task.

## Package-specific instructions

### packages/diagram/src/likec4diagram/xyflow-sequence

This directory has a copy of the sequence layouter from `@likec4/layouts`, because the diagram must not import that package. The canonical implementation is `packages/layouts/src/sequence/`. The copy is not only for development: it also runs in production, in the browser.

Runtime use:

- When a view is laid out: `GraphvizLayoter` in `packages/layouts/src/graphviz/GraphvizLayoter.ts` calls `calcSequenceLayout(diagram)` and stores the result in `view.sequenceLayout`.
- When a view is shown: `sequenceLayoutToXY()` in `sequence-view-to-xy.ts` takes `view.sequenceLayout`. It calculates the layout again with the local `calcSequenceLayout(view, flow, collapsedFlows)` when a subflow is collapsed or the view has a manual layout.

So a change made on one side only shows up as a layout that jumps when the user collapses a subflow. To see a change of the copy in the dev app, collapse a subflow or open a view with a manual layout.

Mirrored with `packages/layouts/src/sequence/`; keep these files in sync:

- `_types.ts`
- `const.ts`
- `layouter.ts`
- `sequence-view.ts`
- `utils.ts`
- `utils.spec.ts`

Local to this directory; do not copy to layouts:

- `sequence-view-to-xy.ts`, which contains `sequenceLayoutToXY()` and converts the layout into XYFlow nodes and edges for `../convert-to-xyflow.ts`.

Local to the layouts side:

- `packages/layouts/src/sequence/index.ts`, which contains public exports.

Syncing rules:

- Iterate here first, then port stable changes to `packages/layouts/src/sequence/`.
- Syncing is not a blind file copy. `sequence-view.ts` intentionally differs: here `calcSequenceLayout(view, flow, collapsedFlows)` gets the flow and the collapsed subflows from the caller and marks hidden steps; in layouts, `calcSequenceLayout(view)` computes the flow itself and knows nothing about collapsed subflows.
- `const.ts` exports such as `SeqZIndex` are consumed only by local `sequence-view-to-xy.ts`, but the file is mirrored. Keep values consistent when syncing.
- Always diff the two directories before syncing; do not assume they are currently identical.
- After porting, run tests in both packages because `utils.spec.ts` exists in each.
- Typecheck `packages/layouts` after porting.
- Never import `@likec4/layouts` from `packages/diagram`.
