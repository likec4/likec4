---
'likec4': patch
'@likec4/diagram': patch
---

New `enableStickyCompoundHeaders` prop of the diagram, off by default: title and buttons of a compound stay in the view, when the compound is wider or taller than the screen. Over the content they are one small bar, that does not grow with the zoom: the title of a nested compound pushes out the title of its parent.
