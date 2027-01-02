---
'@likec4/core': patch
---

Fix `include X.* -> * where …`, `* -> X.* where …` and `X.* <-> * where …` losing relationships when elements nested in the selected ones are related to each other. These relationships now connect the selected elements, and the view no longer gets an extra parent box around a nested element.
