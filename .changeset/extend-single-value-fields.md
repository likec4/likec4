---
'@likec4/language-server': patch
'likec4': patch
'likec4-vscode': patch
---

`extend` can set `description`, `summary` and `technology` of an element, and `description` and `technology` of a relationship, when they do not have them yet. Setting a field that the element or relationship already defines, or that another `extend` sets, is a validation error. A value that comes from the element or relationship kind is a default, and `extend` replaces it.

Relationship `extend` now also matches a relationship whose title comes from its kind, so its tags, links and metadata are no longer dropped.
