---
'@likec4/core': patch
'@likec4/layouts': patch
'@likec4/diagram': patch
---

Dynamic view with a manual layout saved before v1.59 shows a clear error, asking to reset the manual layout or sync it with the latest, instead of crashing later in the walkthrough.

`flow` of a layouted dynamic view is now required, and `isDynamicViewWithFlow` is removed: use `isDynamicView`. Removed the deprecated sequence parallel areas: `parallelAreas` in the sequence layout, the `seq-parallel` node and the `seqParallel` custom node renderer.
