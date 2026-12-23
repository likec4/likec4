---
'@likec4/language-server': patch
---

`not` in a `where` predicate now applies only to the following condition or parenthesized group, not the rest of the expression: `not A and B` filters as `(not A) and B`, and `not A or B` as `(not A) or B`. Fixes [#3739](https://github.com/likec4/likec4/issues/3739).
