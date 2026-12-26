---
'@likec4/core': patch
---

In deployment views, a relation included by its exact ends (`include n2.service -> n1.db`) is now shown even if the same relation is also shown inside another node. Fixes [#1475](https://github.com/likec4/likec4/issues/1475).
