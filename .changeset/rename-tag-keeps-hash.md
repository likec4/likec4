---
'@likec4/language-server': patch
---

Renaming a tag in the editor keeps the `#` in its usages. Before, renaming `tag t1` to `t2` replaced every `#t1` with `t2` (dropping the `#`), and renaming from a `#t1` usage to `#t2` wrote `tag #t2` in the specification. Both broke the model.
