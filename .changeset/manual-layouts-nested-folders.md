---
'@likec4/language-server': patch
'likec4': patch
---

Manual layouts are read only from the configured folder, not from its subfolders. Changes of a view are no longer hidden by an older layout of the same view in a subfolder, e.g. after changing `manualLayouts.outDir`.
