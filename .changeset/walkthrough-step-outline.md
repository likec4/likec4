---
'@likec4/diagram': patch
'@likec4/style-preset': patch
'likec4': patch
---

The dynamic view walkthrough now always uses the step outline, in both the Diagram and the Sequence variant. The outline shows the steps, the notes of the current step and the nested flows. The old walkthrough controls in the top bar (Stop, Previous, step counter, Next), the separate notes panel and the orange frame for parallel steps are gone. The `likec4.walkthrough.parallelFrame` color token is removed.
