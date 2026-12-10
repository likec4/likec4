---
'likec4': patch
'@likec4/core': patch
'@likec4/language-server': patch
'@likec4/generators': patch
'likec4-vscode': patch
---

Element kinds in `specification` can define `metadata`. Every element of the kind gets it, and the element's own metadata wins key by key, also in models made with the `Builder`. Generating DSL from the model writes the metadata on the kind.
