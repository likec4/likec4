---
'@likec4/language-server': patch
'@likec4/language-services': patch
'likec4': patch
---

Large workspaces, especially with many projects, open faster and update faster after an edit.

Fixed views that stayed outdated after a change in a document shared between projects: now every project that includes the document is updated, not only the one that owns it.
