---
'likec4': patch
'@likec4/vite-plugin': patch
---

The projects overview can hide projects, group them into nested frames, order the frames, color the frames and projects from metadata, and draw orthogonal edges. Set `projectsOverview` in `likec4.app.config.ts`. The `by` option of `groupBy`, `colorBy` and `exclude` takes a metadata key or a function of the project. The `colors` option of `groupBy` and `colorBy` takes a function of the value too. `order` takes a list or a comparator, and `routing` takes `spline` or `ortho`. A project without the grouping key stays in its parent frame, or on the canvas.

The projects overview side panel can show or hide frames and edge bundles, show only one frame, search projects, highlight a project with its neighbors, and show edge counts between frames and per project. It also shows a color legend. The overview exports to the same formats as other views: PNG, JPG, DOT, D2, Mermaid, PlantUML and Draw.io. `webapp.exportFormats` controls the formats, and the overview offers a format only when every project enables it.

A large projects overview now uses reduced graphics, so zooming does not drop frames.
