---
'@likec4/core': patch
---

Faster model building and view computation for large models. Ordering elements so that parents come before children now takes linear time instead of quadratic, so building a model with thousands of elements is several times faster.
