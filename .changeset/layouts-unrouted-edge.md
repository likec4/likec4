---
'@likec4/layouts': patch
'likec4': patch
---

An edge Graphviz could not route (`triangulation failed`, no `_draw_` in its output) no longer fails the whole view: it is drawn as a straight segment between the borders of its nodes, its label in the middle, with a warning.
