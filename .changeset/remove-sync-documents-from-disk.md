---
'@likec4/language-services': patch
'likec4': patch
---

Removed `LikeC4.syncDocumentsFromDisk()`. To pick up changes on disk, open the workspace with `watch: true` and subscribe with `onModelUpdate()`.
